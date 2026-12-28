"""
Безопасность: хеширование паролей и JWT.

Решения, зафиксированные с пользователем:
- Argon2id (`argon2-cffi`) для паролей — современная рекомендация OWASP,
  устойчивее к GPU-перебору, чем bcrypt.
- Access-токен — короткоживущий (по умолчанию 15 минут), самодостаточный
  JWT: содержит роль/permissions/is_owner, поэтому проверка прав на
  обычных запросах НЕ требует похода в БД (важно для требования 8 —
  горизонтальное масштабирование, ни один инстанс api не более "тяжёлый",
  чем другой). Плата за это — права могут "протухнуть" не мгновенно при
  деактивации сотрудника, а в пределах TTL access-токена; см. компенсацию
  в app/core/redis_client.py (toggle_active сразу отзывает refresh-токены).
- Refresh-токен — JWT, валидность которого ДОПОЛНИТЕЛЬНО подтверждается
  в Redis по `jti` (см. redis_client.py). Это и даёт revoke/logout-all:
  сам JWT может быть формально не истёкшим, но если его `jti` удалён из
  Redis — `verify_refresh_token` отклоняет его.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from argon2.low_level import Type as Argon2Type

from app.core.config import settings
from app.core.exceptions import UnauthorizedError
from app.domain.enums import Permission, RoleName

# --- Пароли (Argon2id) -------------------------------------------------------
#
# Параметры закреплены ЯВНО (а не оставлены как аргументы по умолчанию
# конструктора `PasswordHasher()`), хотя сейчас они совпадают со значениями
# по умолчанию argon2-cffi. Причина: библиотека может в будущем релизе
# изменить свои дефолты — явная фиксация делает параметры хеширования
# частью аудируемого кода проекта, а не "невидимой" зависимостью от версии
# пакета. Значения превышают минимальные рекомендации OWASP для Argon2id
# (OWASP: >=19 MiB память при t=2,p=1 — здесь 64 MiB при t=3,p=4).
_password_hasher = PasswordHasher(
    time_cost=3,
    memory_cost=65536,  # 64 MiB
    parallelism=4,
    hash_len=32,
    salt_len=16,
    type=Argon2Type.ID,  # Argon2id (устойчив и к GPU-, и к side-channel-атакам)
)


def hash_password(plain_password: str) -> str:
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        _password_hasher.verify(password_hash, plain_password)
    except VerifyMismatchError:
        return False
    return True


def needs_rehash(password_hash: str) -> bool:
    """
    Argon2-параметры (memory cost и т.д.) могут со временем ужесточаться.
    Реализация логина (Фаза E) должна вызывать это после успешной проверки
    и при True — перехешировать и сохранить новый хеш, не требуя от
    пользователя смены пароля.
    """
    return _password_hasher.check_needs_rehash(password_hash)


# --- JWT ----------------------------------------------------------------


class TokenType(StrEnum):
    ACCESS = "access"
    REFRESH = "refresh"
    # Волна 3, п.B.4 техаудита от 2026-07-06: третий, отдельный тип токена —
    # НЕ access и НЕ refresh, поэтому существующие проверки типа токена
    # (`decode_access_token`/`decode_refresh_token`) автоматически отклонят
    # его, если его попытаются использовать не по назначению (та же защита
    # от путаницы типов токенов, что уже протестирована для access/refresh).
    # Выдаётся после успешной проверки пароля, ДО выдачи настоящих токенов,
    # если у сотрудника включена 2FA — обменивается вместе с TOTP-кодом на
    # реальную пару токенов в `POST /auth/2fa/verify`.
    MFA_PENDING = "mfa_pending"
    # 2026-07: вход покупателей через Google (см. customer_auth_service.py).
    # Намеренно ДВА НОВЫХ отдельных значения, а не переиспользование ACCESS/
    # REFRESH выше — по той же логике, что и у MFA_PENDING: токен покупателя
    # не несёт role/permissions/is_owner (их у покупателя просто нет), и
    # если такой токен случайно попадёт в employee-эндпоинт, проверка типа
    # отклонит его СРАЗУ, до попытки прочитать несуществующие claims.
    CUSTOMER_ACCESS = "customer_access"
    CUSTOMER_REFRESH = "customer_refresh"


@dataclass(frozen=True, kw_only=True)
class AccessTokenPayload:
    """Декодированный access-токен — то, что несёт RBAC-зависимость (deps.py)."""

    employee_id: uuid.UUID
    full_name: str
    role: RoleName
    is_owner: bool
    permissions: list[Permission]
    store_id: uuid.UUID | None


@dataclass(frozen=True, kw_only=True)
class RefreshTokenPayload:
    employee_id: uuid.UUID
    jti: str
    expires_at: datetime


@dataclass(frozen=True, kw_only=True)
class MfaPendingTokenPayload:
    employee_id: uuid.UUID


def _encode(claims: dict[str, Any]) -> str:
    return jwt.encode(claims, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def _decode(token: str) -> dict[str, Any]:
    try:
        payload: dict[str, Any] = jwt.decode(
            token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM]
        )
    except jwt.ExpiredSignatureError as exc:
        raise UnauthorizedError("Срок действия токена истёк") from exc
    except jwt.InvalidTokenError as exc:
        raise UnauthorizedError("Невалидный токен") from exc
    return payload


def create_access_token(
    *,
    employee_id: uuid.UUID,
    full_name: str,
    role: RoleName,
    is_owner: bool,
    permissions: list[Permission],
    store_id: uuid.UUID | None,
) -> str:
    now = datetime.now(UTC)
    claims = {
        "type": TokenType.ACCESS,
        "sub": str(employee_id),
        "full_name": full_name,
        "role": role.value,
        "is_owner": is_owner,
        "permissions": [p.value for p in permissions],
        "store_id": str(store_id) if store_id else None,
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return _encode(claims)


def create_refresh_token(*, employee_id: uuid.UUID) -> tuple[str, str, datetime]:
    """Возвращает (token, jti, expires_at) — jti/expires_at нужны вызывающему для записи в Redis."""
    now = datetime.now(UTC)
    jti = uuid.uuid4().hex
    expires_at = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    claims = {
        "type": TokenType.REFRESH,
        "sub": str(employee_id),
        "jti": jti,
        "iat": now,
        "exp": expires_at,
    }
    return _encode(claims), jti, expires_at


def decode_access_token(token: str) -> AccessTokenPayload:
    payload = _decode(token)
    if payload.get("type") != TokenType.ACCESS:
        raise UnauthorizedError("Ожидался access-токен")
    store_id_raw = payload.get("store_id")
    return AccessTokenPayload(
        employee_id=uuid.UUID(payload["sub"]),
        full_name=payload.get("full_name", ""),
        role=RoleName(payload["role"]),
        is_owner=bool(payload["is_owner"]),
        permissions=[Permission(p) for p in payload.get("permissions", [])],
        store_id=uuid.UUID(store_id_raw) if store_id_raw else None,
    )


def decode_refresh_token(token: str) -> RefreshTokenPayload:
    payload = _decode(token)
    if payload.get("type") != TokenType.REFRESH:
        raise UnauthorizedError("Ожидался refresh-токен")
    return RefreshTokenPayload(
        employee_id=uuid.UUID(payload["sub"]),
        jti=payload["jti"],
        expires_at=datetime.fromtimestamp(payload["exp"], tz=UTC),
    )


def create_mfa_pending_token(*, employee_id: uuid.UUID) -> str:
    """
    Волна 3, п.B.4: выдаётся вместо полной пары токенов, если у сотрудника
    включена 2FA — сам по себе НЕ даёт доступа ни к одному защищённому
    эндпоинту (`decode_access_token` его отклонит по несовпадению `type`),
    только к `POST /auth/2fa/verify` вместе с верным TOTP-кодом.
    """
    now = datetime.now(UTC)
    claims = {
        "type": TokenType.MFA_PENDING,
        "sub": str(employee_id),
        "iat": now,
        "exp": now + timedelta(minutes=settings.MFA_PENDING_TOKEN_EXPIRE_MINUTES),
    }
    return _encode(claims)


def decode_mfa_pending_token(token: str) -> MfaPendingTokenPayload:
    payload = _decode(token)
    if payload.get("type") != TokenType.MFA_PENDING:
        raise UnauthorizedError("Ожидался промежуточный токен подтверждения 2FA")
    return MfaPendingTokenPayload(employee_id=uuid.UUID(payload["sub"]))


# ---------------------------------------------------------------------------
# 2026-07: токены покупателей (вход через Google) — намеренно ОТДЕЛЬНЫЕ от
# access/refresh сотрудников выше. Не переиспользуют AccessTokenPayload/
# create_access_token: та функция подписи требует role/permissions/is_owner/
# store_id — понятий, которых у покупателя просто нет, и городить их как
# фиктивные значения было бы хуже, чем короткий отдельный набор функций
# с той же структурой (payload -> _encode/_decode), что и выше.
# ---------------------------------------------------------------------------


@dataclass(frozen=True, kw_only=True)
class CustomerAccessTokenPayload:
    customer_id: uuid.UUID
    full_name: str
    email: str


@dataclass(frozen=True, kw_only=True)
class CustomerRefreshTokenPayload:
    customer_id: uuid.UUID
    jti: str
    expires_at: datetime


def create_customer_access_token(*, customer_id: uuid.UUID, full_name: str, email: str) -> str:
    now = datetime.now(UTC)
    claims = {
        "type": TokenType.CUSTOMER_ACCESS,
        "sub": str(customer_id),
        "full_name": full_name,
        "email": email,
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return _encode(claims)


def create_customer_refresh_token(*, customer_id: uuid.UUID) -> tuple[str, str, datetime]:
    """
    Возвращает (token, jti, expires_at) — jti/expires_at идут в Redis
    (CustomerRefreshTokenStore), как и у сотрудников.
    """
    now = datetime.now(UTC)
    jti = uuid.uuid4().hex
    expires_at = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    claims = {
        "type": TokenType.CUSTOMER_REFRESH,
        "sub": str(customer_id),
        "jti": jti,
        "iat": now,
        "exp": expires_at,
    }
    return _encode(claims), jti, expires_at


def decode_customer_access_token(token: str) -> CustomerAccessTokenPayload:
    payload = _decode(token)
    if payload.get("type") != TokenType.CUSTOMER_ACCESS:
        raise UnauthorizedError("Ожидался access-токен покупателя")
    return CustomerAccessTokenPayload(
        customer_id=uuid.UUID(payload["sub"]),
        full_name=payload.get("full_name", ""),
        email=payload.get("email", ""),
    )


def decode_customer_refresh_token(token: str) -> CustomerRefreshTokenPayload:
    payload = _decode(token)
    if payload.get("type") != TokenType.CUSTOMER_REFRESH:
        raise UnauthorizedError("Ожидался refresh-токен покупателя")
    return CustomerRefreshTokenPayload(
        customer_id=uuid.UUID(payload["sub"]),
        jti=payload["jti"],
        expires_at=datetime.fromtimestamp(payload["exp"], tz=UTC),
    )
