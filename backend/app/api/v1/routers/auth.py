"""
Auth-роутер. Тонкий слой: валидация запроса (Pydantic) -> вызов AuthService
-> приведение результата к HTTP-ответу. Никакой бизнес-логики здесь нет —
она целиком в `app/services/auth_service.py`, эта дисциплина (router никогда
не обращается к репозиторию напрямую) соблюдается так же строго, как и на
фронте (`hooks -> services -> repositories`).
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, status

from app.core.deps import (
    AuthServiceDep,
    CurrentUser,
    CurrentUserDep,
    get_employee_repository,
    require_permission,
)
from app.core.exceptions import ForbiddenError, NotFoundError, UnauthorizedError
from app.core.rate_limit import limiter, login_limit, refresh_limit
from app.core.security import create_mfa_pending_token
from app.domain.enums import Permission, RoleName
from app.repositories.sqlalchemy.employee_repository import SQLAlchemyEmployeeRepository
from app.schemas.auth import (
    AuthSuccessResponse,
    ChangePasswordRequest,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    TotpChallengeResponse,
    TotpConfirmRequest,
    TotpDisableRequest,
    TotpSetupResponse,
    TotpStatusResponse,
    TotpVerifyLoginRequest,
    UserDTO,
)
from app.schemas.mappers.auth_mapper import employee_to_user_dto, owner_employee_to_user_dto

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/owner-login",
    response_model=AuthSuccessResponse | TotpChallengeResponse,
    summary="Вход владельца",
)
@limiter.limit(login_limit)
async def owner_login(
    request: Request, body: LoginRequest, auth_service: AuthServiceDep
) -> AuthSuccessResponse | TotpChallengeResponse:
    result = await auth_service.owner_login(body.login, body.password)
    if not result.ok or result.user is None:
        raise UnauthorizedError(result.reason or "Неверный логин или пароль владельца")
    if result.requires_totp:
        # Волна 3, п.B.4: пароль верный, но токены ещё не выдаются — нужен
        # второй фактор (см. докстринг TotpChallengeResponse).
        return TotpChallengeResponse(mfa_token=create_mfa_pending_token(employee_id=result.user.id))
    tokens = await auth_service.issue_tokens(result.user)
    return AuthSuccessResponse(ok=True, user=result.user, tokens=tokens)


@router.post(
    "/login", response_model=AuthSuccessResponse | TotpChallengeResponse, summary="Вход сотрудника"
)
@limiter.limit(login_limit)
async def employee_login(
    request: Request, body: LoginRequest, auth_service: AuthServiceDep
) -> AuthSuccessResponse | TotpChallengeResponse:
    result = await auth_service.employee_login(body.login, body.password)
    if not result.ok or result.user is None:
        raise UnauthorizedError(result.reason or "Неверный логин или пароль")
    if result.requires_totp:
        return TotpChallengeResponse(mfa_token=create_mfa_pending_token(employee_id=result.user.id))
    tokens = await auth_service.issue_tokens(result.user)
    return AuthSuccessResponse(ok=True, user=result.user, tokens=tokens)


@router.post("/refresh", response_model=AuthSuccessResponse, summary="Обновить пару токенов")
@limiter.limit(refresh_limit)
async def refresh(
    request: Request, body: RefreshRequest, auth_service: AuthServiceDep
) -> AuthSuccessResponse:
    user, tokens = await auth_service.refresh(body.refresh_token)
    return AuthSuccessResponse(ok=True, user=user, tokens=tokens)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Выйти с текущего устройства (отозвать один refresh-токен)",
)
async def logout(body: LogoutRequest, auth_service: AuthServiceDep) -> None:
    await auth_service.logout(body.refresh_token)


@router.post(
    "/logout-all",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Выйти со всех устройств (отозвать все refresh-токены сотрудника)",
)
async def logout_all(current_user: CurrentUserDep, auth_service: AuthServiceDep) -> None:
    await auth_service.logout_all(current_user.id)


@router.get("/me", response_model=UserDTO, summary="Текущий пользователь")
async def me(
    current_user: CurrentUserDep,
    employee_repository: Annotated[SQLAlchemyEmployeeRepository, Depends(get_employee_repository)],
) -> UserDTO:
    """
    Сознательно перечитывает сотрудника из БД (не доверяет только claims
    токена) — `/me` должен отражать самую свежую правду (актуальные права,
    is_active), даже если access-токен был выпущен несколько минут назад.
    """
    employee = await employee_repository.find_by_id(current_user.id)
    if employee is None or not employee.is_active:
        raise UnauthorizedError("Сотрудник не найден или деактивирован")
    if current_user.is_owner:
        return owner_employee_to_user_dto(employee)
    return employee_to_user_dto(employee)


@router.post(
    "/change-password",
    response_model=AuthSuccessResponse,
    summary="Сменить свой пароль",
)
async def change_password(
    body: ChangePasswordRequest,
    current_user: CurrentUserDep,
    auth_service: AuthServiceDep,
) -> AuthSuccessResponse:
    """
    Self-service: пользователь меняет СВОЙ собственный пароль, подтвердив
    текущий. Все остальные сессии (другие устройства) отзываются автоматически
    (см. `AuthService.change_password`), эта сессия получает новую пару токенов.
    """
    user, tokens = await auth_service.change_password(
        employee_id=current_user.id,
        old_password=body.old_password,
        new_password=body.new_password,
    )
    return AuthSuccessResponse(ok=True, user=user, tokens=tokens)


@router.post(
    "/revoke-sessions/{employee_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Принудительно завершить все сессии сотрудника (администратор)",
)
async def revoke_employee_sessions(
    employee_id: UUID,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.EMPLOYEES_MANAGE))],
    auth_service: AuthServiceDep,
    employee_repository: Annotated[SQLAlchemyEmployeeRepository, Depends(get_employee_repository)],
) -> None:
    """
    Отличается от `/logout-all`: та отзывает СОБСТВЕННЫЕ сессии вызывающего,
    эта — сессии ДРУГОГО сотрудника (например, немедленный force-logout при
    увольнении или подозрении на компрометацию аккаунта, не дожидаясь TTL
    access-токена).

    Защита от privilege escalation: обладатель права `EMPLOYEES_MANAGE`
    (например, роль `administrator`) НЕ может завершить сессии владельца —
    иначе делегируемое операционное право фактически давало бы контроль над
    учётной записью владельца. Владелец может завершить сессии кого угодно,
    включая другого владельца, если их несколько.
    """
    target = await employee_repository.find_by_id(employee_id)
    if target is None:
        raise NotFoundError("Сотрудник не найден")
    if target.role == RoleName.OWNER and not current_user.is_owner:
        raise ForbiddenError("Только владелец может завершать сессии владельца")

    await auth_service.logout_all(employee_id)


# ---------------------------------------------------------------------------
# 2FA / TOTP (волна 3, п.B.4 техаудита от 2026-07-06) — опциональный второй
# фактор, самостоятельно включаемый/выключаемый сотрудником на своём же
# аккаунте (тот же принцип self-service, что и у /change-password — не
# требует отдельного Permission, речь о защите СОБСТВЕННОГО логина).
# Наиболее ценно для ролей owner/administrator (полный доступ), но не
# ограничено ими технически — 2FA для менеджера/продавца тоже не вредит.
# ---------------------------------------------------------------------------


@router.post(
    "/2fa/verify",
    response_model=AuthSuccessResponse,
    summary="Завершить вход, подтвердив TOTP-код (второй шаг при включённой 2FA)",
)
@limiter.limit(login_limit)
async def verify_totp_login(
    request: Request, body: TotpVerifyLoginRequest, auth_service: AuthServiceDep
) -> AuthSuccessResponse:
    """Тот же строгий лимит, что и у самого логина — подбор TOTP-кода тоже нужно ограничивать."""
    user, tokens = await auth_service.verify_totp_and_issue_tokens(body.mfa_token, body.code)
    return AuthSuccessResponse(ok=True, user=user, tokens=tokens)


@router.get("/2fa/status", response_model=TotpStatusResponse, summary="Включена ли 2FA у меня")
async def totp_status(
    current_user: CurrentUserDep, auth_service: AuthServiceDep
) -> TotpStatusResponse:
    enabled = await auth_service.get_totp_status(current_user.id)
    return TotpStatusResponse(enabled=enabled)


@router.post(
    "/2fa/setup",
    response_model=TotpSetupResponse,
    summary="Начать включение 2FA (сгенерировать секрет, ещё не активен)",
)
async def setup_totp(
    current_user: CurrentUserDep,
    auth_service: AuthServiceDep,
    employee_repository: Annotated[SQLAlchemyEmployeeRepository, Depends(get_employee_repository)],
) -> TotpSetupResponse:
    employee = await employee_repository.find_by_id(current_user.id)
    if employee is None:
        raise UnauthorizedError("Сотрудник не найден")
    return await auth_service.setup_totp(current_user.id, login=employee.login)


@router.post(
    "/2fa/confirm",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Подтвердить включение 2FA первым верным кодом",
)
async def confirm_totp(
    body: TotpConfirmRequest, current_user: CurrentUserDep, auth_service: AuthServiceDep
) -> None:
    await auth_service.confirm_totp(current_user.id, body.code)


@router.post(
    "/2fa/disable",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Отключить 2FA (требует пароль)",
)
async def disable_totp(
    body: TotpDisableRequest, current_user: CurrentUserDep, auth_service: AuthServiceDep
) -> None:
    await auth_service.disable_totp(current_user.id, body.password)
