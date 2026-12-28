"""
Зеркало `AuthService.ts`: единая точка входа для логина владельца и
сотрудника, возвращает `LoginResult` — никогда пароль или хэш. Проверка
пароля происходит внутри репозитория (как и на фронте), сервис только
оркестрирует и приводит результат к единому формату.

`issue_tokens`/`refresh`/`logout*` — это то, чего не было и не могло быть
в `AuthService.ts` (фронт раньше не знал о JWT вообще). Это не изменение
существующей бизнес-логики, а её расширение ровно там, где появилось
новое требование (токены), без переписывания уже перенесённых методов.
"""

import uuid

from app.core import totp
from app.core.exceptions import UnauthorizedError
from app.core.logging_config import logger
from app.core.redis_client import RefreshTokenStore
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_mfa_pending_token,
    decode_refresh_token,
)
from app.domain.entities.employee import Employee
from app.domain.enums import Permission, RoleName
from app.repositories.interfaces.auth_repository import IAuthRepository
from app.repositories.interfaces.employee_repository import IEmployeeRepository
from app.schemas.auth import LoginResult, TokenPair, TotpSetupResponse, UserDTO
from app.schemas.mappers.auth_mapper import employee_to_user_dto, owner_employee_to_user_dto


class AuthService:
    def __init__(
        self,
        auth_repository: IAuthRepository,
        employee_repository: IEmployeeRepository,
        refresh_tokens: RefreshTokenStore,
    ) -> None:
        self._auth_repository = auth_repository
        self._employee_repository = employee_repository
        self._refresh_tokens = refresh_tokens

    async def owner_login(self, login: str, password: str) -> LoginResult:
        result = await self._auth_repository.owner_login(login, password)
        if not result.ok:
            # Волна 2, п.2.1 техаудита от 2026-07-06: неуспешные попытки
            # входа — минимум, требуемый аудитом для диагностики брутфорса.
            # Пароль в лог НЕ попадает ни при каких обстоятельствах.
            logger.warning("owner_login_failed", extra={"login": login})
            return LoginResult(ok=False, reason="Неверный логин или пароль владельца")

        # Owner — реальная строка employees (подтверждённое решение), поэтому
        # для построения UserDTO с правильным id нужен сам Employee, а не
        # только OwnerAuthResult (он содержит лишь имя — см. IAuthRepository.ts).
        owner = await self._find_owner_by_login(login)
        if owner is None:  # защитный случай: гонка между owner_login и delete
            return LoginResult(ok=False, reason="Неверный логин или пароль владельца")

        requires_totp = await self._employee_repository.is_totp_enabled(owner.id)
        return LoginResult(
            ok=True, user=owner_employee_to_user_dto(owner), requires_totp=requires_totp
        )

    async def employee_login(self, login: str, password: str) -> LoginResult:
        result = await self._employee_repository.authenticate(login, password)
        if not result.ok or result.employee is None:
            logger.warning("employee_login_failed", extra={"login": login})
            return LoginResult(ok=False, reason=result.reason)

        employee = await self._employee_repository.find_by_id(result.employee.id)
        if employee is None:
            return LoginResult(ok=False, reason=result.reason)

        requires_totp = await self._employee_repository.is_totp_enabled(employee.id)
        return LoginResult(
            ok=True, user=employee_to_user_dto(employee), requires_totp=requires_totp
        )

    def can_access(self, user: UserDTO | None, permission: Permission) -> bool:
        """Зеркало `AuthService.canAccess`."""
        if user is None:
            return False
        if user.is_owner:
            return True
        return permission in user.permissions

    # --- Токены (Фаза D, не имеет TS-аналога) -------------------------------

    async def issue_tokens(self, user: UserDTO) -> TokenPair:
        from app.core.config import settings

        access_token = create_access_token(
            employee_id=user.id,
            full_name=user.full_name,
            role=user.role,
            is_owner=user.is_owner,
            permissions=user.permissions,
            store_id=user.store_id,
        )
        refresh_token, jti, expires_at = create_refresh_token(employee_id=user.id)
        await self._refresh_tokens.store(employee_id=user.id, jti=jti, expires_at=expires_at)

        return TokenPair(
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        )

    async def refresh(self, refresh_token: str) -> tuple[UserDTO, TokenPair]:
        payload = decode_refresh_token(refresh_token)

        if not await self._refresh_tokens.is_valid(
            jti=payload.jti, employee_id=payload.employee_id
        ):
            raise UnauthorizedError("Refresh-токен отозван или недействителен")

        employee = await self._employee_repository.find_by_id(payload.employee_id)
        if employee is None or not employee.is_active:
            await self._refresh_tokens.revoke_all(employee_id=payload.employee_id)
            raise UnauthorizedError("Сотрудник не найден или деактивирован")

        # Ротация: старый refresh-токен немедленно недействителен, даже если
        # его JWT формально ещё не истёк — защита от повторного использования
        # украденного токена (replay).
        await self._refresh_tokens.revoke(jti=payload.jti, employee_id=payload.employee_id)

        # 16.10.2026: было дублированием логики "owner или нет" (тот же
        # if/else теперь живёт внутри employee_to_user_dto() — см. её
        # докстринг в auth_mapper.py) — единственный источник правды.
        user = employee_to_user_dto(employee)
        tokens = await self.issue_tokens(user)
        return user, tokens

    async def logout(self, refresh_token: str) -> None:
        payload = decode_refresh_token(refresh_token)
        await self._refresh_tokens.revoke(jti=payload.jti, employee_id=payload.employee_id)

    async def logout_all(self, employee_id: uuid.UUID) -> None:
        await self._refresh_tokens.revoke_all(employee_id=employee_id)

    async def change_password(
        self, *, employee_id: uuid.UUID, old_password: str, new_password: str
    ) -> tuple[UserDTO, TokenPair]:
        """
        Self-service смена пароля: проверяет текущий пароль (без
        `authenticate()`, чтобы не выставлять `last_login_at` — это не
        событие входа), меняет пароль (что попутно отзывает ВСЕ refresh-
        токены, включая текущую сессию — см. `change_password` в
        `SQLAlchemyEmployeeRepository`), затем сразу выпускает новую пару
        токенов для ЭТОЙ сессии, чтобы пользователь не терял текущий вход,
        пока все остальные устройства оказываются разлогинены.
        """
        employee = await self._employee_repository.find_by_id(employee_id)
        if employee is None:
            raise UnauthorizedError("Сотрудник не найден")

        if not await self._employee_repository.verify_password(employee_id, old_password):
            raise UnauthorizedError("Неверный текущий пароль")

        await self._employee_repository.change_password(employee_id, new_password)

        user = employee_to_user_dto(employee)  # owner-ветка внутри — см. auth_mapper.py
        tokens = await self.issue_tokens(user)
        return user, tokens

    async def _find_owner_by_login(self, login: str) -> Employee | None:
        return await self._employee_repository.find_by_login_and_role(login, RoleName.OWNER)

    # --- 2FA / TOTP (волна 3, п.B.4 техаудита от 2026-07-06) ----------------

    async def verify_totp_and_issue_tokens(
        self, mfa_token: str, code: str
    ) -> tuple[UserDTO, TokenPair]:
        """
        Второй шаг логина при включённой 2FA: обменивает промежуточный
        `mfa_token` (выданный `owner_login`/`employee_login` вместо токенов,
        когда `requires_totp=True`) вместе с верным TOTP-кодом на настоящую
        пару токенов — тот же путь выдачи, что и у обычного логина
        (`issue_tokens`), просто с дополнительной проверкой перед ним.
        """
        payload = decode_mfa_pending_token(mfa_token)

        employee = await self._employee_repository.find_by_id(payload.employee_id)
        if employee is None or not employee.is_active:
            raise UnauthorizedError("Сотрудник не найден или деактивирован")

        secret = await self._employee_repository.get_totp_secret(payload.employee_id)
        enabled = await self._employee_repository.is_totp_enabled(payload.employee_id)
        if secret is None or not enabled:
            # Не должно происходить в норме (mfa_token выдаётся только когда
            # requires_totp=True), но 2FA могли отключить МЕЖДУ выдачей
            # mfa_token и этим запросом — тогда честный ответ "2FA больше не
            # требуется", а не подтверждение несуществующего кода.
            raise UnauthorizedError("2FA не включена для этого аккаунта")

        if not totp.verify_code(secret, code):
            logger.warning(
                "totp_verification_failed", extra={"employee_id": str(payload.employee_id)}
            )
            raise UnauthorizedError("Неверный код двухфакторной аутентификации")

        user = employee_to_user_dto(employee)  # owner-ветка внутри — см. auth_mapper.py
        tokens = await self.issue_tokens(user)
        logger.info("totp_verification_succeeded", extra={"employee_id": str(employee.id)})
        return user, tokens

    async def get_totp_status(self, employee_id: uuid.UUID) -> bool:
        return await self._employee_repository.is_totp_enabled(employee_id)

    async def setup_totp(self, employee_id: uuid.UUID, *, login: str) -> TotpSetupResponse:
        """
        Начинает (или перезапускает) включение 2FA — генерирует НОВЫЙ секрет
        и сохраняет его как неподтверждённый (`totp_enabled` остаётся False,
        см. `IEmployeeRepository.begin_totp_enrollment`). Повторный вызов до
        `confirm_totp` просто заменяет секрет — старый QR становится
        недействителен, что ожидаемо (пользователь пересканирует новый).
        """
        if await self._employee_repository.is_totp_enabled(employee_id):
            raise UnauthorizedError(
                "2FA уже включена — сначала отключите её, чтобы настроить заново"
            )
        secret = totp.generate_secret()
        await self._employee_repository.begin_totp_enrollment(employee_id, secret)
        return TotpSetupResponse(
            secret=secret, provisioning_uri=totp.provisioning_uri(secret, account_login=login)
        )

    async def confirm_totp(self, employee_id: uuid.UUID, code: str) -> None:
        secret = await self._employee_repository.get_totp_secret(employee_id)
        if secret is None:
            raise UnauthorizedError("Включение 2FA не было начато — вызовите /auth/2fa/setup")
        if not totp.verify_code(secret, code):
            raise UnauthorizedError("Неверный код — проверьте время на устройстве и повторите")
        await self._employee_repository.confirm_totp_enrollment(employee_id)
        logger.info("totp_enabled", extra={"employee_id": str(employee_id)})

    async def disable_totp(self, employee_id: uuid.UUID, password: str) -> None:
        """Требует пароль — отключение 2FA ослабляет защиту аккаунта, не рутинное действие."""
        if not await self._employee_repository.verify_password(employee_id, password):
            raise UnauthorizedError("Неверный пароль")
        await self._employee_repository.disable_totp(employee_id)
        logger.info("totp_disabled", extra={"employee_id": str(employee_id)})
