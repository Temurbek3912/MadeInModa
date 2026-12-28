"""
Общий хелпер чтения/записи хеша пароля сотрудника + TOTP-секрета (волна 3,
п.B.4 техаудита от 2026-07-06).

Вынесен отдельно, потому что ДВА разных репозитория (`SQLAlchemyEmployeeRepository`
и `SQLAlchemyAuthRepository`) должны проверять пароль одинаково — owner это
просто строка в `employees` с `role=owner` (подтверждённое решение), поэтому
логика хеширования у него ровно та же, что у обычного сотрудника. Дублировать
SQL-запрос к `employee_credentials` в двух местах означало бы риск разойтись
в поведении — вместо этого здесь одна реализация, которую переиспользуют оба.

2FA-функции ниже используются только через `IEmployeeRepository` (не через
`IAuthRepository`) — `AuthService` уже имеет `IEmployeeRepository` в обоих
методах логина (owner и employee), отдельный путь для owner не нужен.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.employee import EmployeeCredential


async def get_password_hash(session: AsyncSession, employee_id: uuid.UUID) -> str | None:
    result = await session.execute(
        select(EmployeeCredential.password_hash).where(
            EmployeeCredential.employee_id == employee_id
        )
    )
    return result.scalar_one_or_none()


async def set_password_hash(
    session: AsyncSession, employee_id: uuid.UUID, password_hash: str
) -> None:
    existing = await session.get(EmployeeCredential, employee_id)
    if existing is not None:
        existing.password_hash = password_hash
        existing.password_changed_at = datetime.now(UTC)
    else:
        session.add(
            EmployeeCredential(
                employee_id=employee_id,
                password_hash=password_hash,
                password_changed_at=datetime.now(UTC),
            )
        )


async def is_totp_enabled(session: AsyncSession, employee_id: uuid.UUID) -> bool:
    result = await session.execute(
        select(EmployeeCredential.totp_enabled).where(EmployeeCredential.employee_id == employee_id)
    )
    return bool(result.scalar_one_or_none())


async def get_totp_secret(session: AsyncSession, employee_id: uuid.UUID) -> str | None:
    result = await session.execute(
        select(EmployeeCredential.totp_secret).where(EmployeeCredential.employee_id == employee_id)
    )
    return result.scalar_one_or_none()


async def set_pending_totp_secret(
    session: AsyncSession, employee_id: uuid.UUID, secret: str
) -> None:
    """Сохраняет секрет НЕ включая 2FA — до подтверждения верным кодом."""
    existing = await session.get(EmployeeCredential, employee_id)
    if existing is None:
        raise LookupError(f"employee_credentials для {employee_id} не существует")
    existing.totp_secret = secret
    existing.totp_enabled = False


async def confirm_totp_enrollment(session: AsyncSession, employee_id: uuid.UUID) -> None:
    existing = await session.get(EmployeeCredential, employee_id)
    if existing is None or existing.totp_secret is None:
        raise LookupError(f"Нет ожидающего подтверждения TOTP-секрета для {employee_id}")
    existing.totp_enabled = True


async def disable_totp(session: AsyncSession, employee_id: uuid.UUID) -> None:
    existing = await session.get(EmployeeCredential, employee_id)
    if existing is not None:
        existing.totp_secret = None
        existing.totp_enabled = False
