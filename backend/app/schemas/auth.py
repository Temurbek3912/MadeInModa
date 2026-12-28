"""Зеркало `UserDTO` (OrderDTO.ts), `IAuthRepository.ts` и `AuthService.LoginResult`."""

import uuid

from pydantic import Field

from app.domain.enums import Permission, RoleName
from app.schemas.base import CamelModel
from app.schemas.employee import EmployeeRead


class UserDTO(CamelModel):
    """То, что видит UI после успешного логина — НИКОГДА не содержит пароль/хэш."""

    id: uuid.UUID
    full_name: str
    login: str
    role: RoleName
    permissions: list[Permission]
    store_id: uuid.UUID | None = None
    is_owner: bool


class OwnerAuthResult(CamelModel):
    ok: bool
    owner_name: str | None = None


class EmployeeAuthResult(CamelModel):
    ok: bool
    employee: EmployeeRead | None = None
    reason: str | None = None


class LoginResult(CamelModel):
    """
    Единый формат ответа обоих логин-эндпоинтов (Фаза D): owner-login и login.

    `requires_totp` (волна 3, п.B.4 техаудита от 2026-07-06): `ok=True` здесь
    означает "пароль верный", НЕ "логин завершён" — если у сотрудника
    включена 2FA, `ok=True, requires_totp=True` означает, что пароль принят,
    но токены ещё не выпущены; роутер в этом случае выдаёт промежуточный
    `mfa_token` вместо `TokenPair` (см. `AuthSuccessResponse`/`TotpChallengeResponse`
    ниже и `POST /auth/2fa/verify`).
    """

    ok: bool
    user: UserDTO | None = None
    reason: str | None = None
    requires_totp: bool = False


# ---------------------------------------------------------------------------
# HTTP-уровень (Фаза D) — то, что реально уходит/приходит по проводу.
#
# LoginResult выше — внутренний результат Service-слоя (зеркало
# AuthService.LoginResult.ts), используется как переходная форма. На HTTP
# дополнительно нужна пара токенов — этого не было и не могло быть в
# исходном TS-контракте (фронт раньше вообще не знал о JWT), поэтому это
# не "переделка" существующей модели, а новый, отдельный wire-формат,
# который будет потреблять ещё не написанный ApiAuthRepository (Фаза I).
# ---------------------------------------------------------------------------


class LoginRequest(CamelModel):
    login: str = Field(max_length=100)  # employees.login: String(100)
    password: str


class TokenPair(CamelModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # секунд до истечения access-токена


class AuthSuccessResponse(CamelModel):
    ok: bool
    user: UserDTO
    tokens: TokenPair


class RefreshRequest(CamelModel):
    refresh_token: str


class LogoutRequest(CamelModel):
    refresh_token: str


class ChangePasswordRequest(CamelModel):
    """
    Self-service смена собственного пароля — новая Auth-возможность (как и
    сами JWT-токены, этого не было на фронте: там был только админский
    сброс чужого пароля без проверки старого, см. EmployeeService.ts).
    """

    old_password: str
    new_password: str = Field(min_length=8)


# ---------------------------------------------------------------------------
# 2FA / TOTP (волна 3, п.B.4 техаудита от 2026-07-06) — целиком новая
# возможность, TS-аналога не существует (на фронте не было даже JWT).
# ---------------------------------------------------------------------------


class TotpChallengeResponse(CamelModel):
    """
    Возвращается ВМЕСТО `AuthSuccessResponse`, если пароль верный, но у
    сотрудника включена 2FA. `ok=False` здесь — это НЕ "неверные учётные
    данные" (для этого отдельно `401`), а "нужен ещё один шаг" — фронт
    должен показать поле ввода TOTP-кода и вызвать `POST /auth/2fa/verify`
    с этим же `mfa_token`.
    """

    ok: bool = False
    requires_totp: bool = True
    mfa_token: str


class TotpVerifyLoginRequest(CamelModel):
    mfa_token: str
    code: str = Field(min_length=6, max_length=6)


class TotpSetupResponse(CamelModel):
    """
    `secret` показывается рядом с QR (сгенерированным на фронте из
    `provisioning_uri`) для ручного ввода, если сканирование недоступно —
    стандартная практика TOTP-онбординга. 2FA ещё НЕ включена на этом шаге —
    только после `POST /auth/2fa/confirm` с верным кодом.
    """

    secret: str
    provisioning_uri: str


class TotpConfirmRequest(CamelModel):
    code: str = Field(min_length=6, max_length=6)


class TotpDisableRequest(CamelModel):
    """Отключение 2FA требует пароль — это ослабление защиты аккаунта, не рутинное действие."""

    password: str


class TotpStatusResponse(CamelModel):
    enabled: bool
