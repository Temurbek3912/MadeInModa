"""
Реализация `IEmployeeRepository` на SQLAlchemy 2.0 (async).

Семантика `authenticate()` зеркалит `LocalEmployeeRepository.ts` 1:1:
1. логин не найден -> reason='Сотрудник с таким логином не найден'
2. is_active=False -> reason='Доступ заблокирован владельцем'
3. неверный пароль -> reason='Неверный пароль'
4. успех -> last_login_at обновляется, домен отдаётся без пароля

Дополнительно (то, чего не могло быть в localStorage-версии):
- пароль сверяется через Argon2id (`app/core/security.py`), а не строковым
  сравнением в открытом виде;
- при успешной верификации, если `needs_rehash()` говорит, что параметры
  хеша устарели, пароль перехешируется прозрачно для пользователя;
- при деактивации (`toggle_active` -> is_active=False) или смене пароля
  немедленно отзываются ВСЕ refresh-токены сотрудника через Redis —
  компенсация задержки RBAC, описанной в `app/core/security.py`.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.redis_client import RefreshTokenStore
from app.core.security import hash_password, needs_rehash, verify_password
from app.db.models.employee import Employee as EmployeeORM
from app.domain.entities.employee import Employee
from app.domain.enums import RoleName
from app.repositories.sqlalchemy import _credentials
from app.repositories.sqlalchemy.mappers import employee_orm_to_domain
from app.schemas.auth import EmployeeAuthResult
from app.schemas.employee import (
    EmployeeCreateInput,
    EmployeeOperationResult,
    EmployeeRead,
    EmployeeUpdateInput,
)


class SQLAlchemyEmployeeRepository:
    """Реализует протокол `IEmployeeRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession, refresh_tokens: RefreshTokenStore) -> None:
        self._session = session
        self._refresh_tokens = refresh_tokens

    async def find_all(self) -> list[Employee]:
        result = await self._session.execute(
            select(EmployeeORM)
            .where(EmployeeORM.deleted_at.is_(None))
            .order_by(EmployeeORM.created_at)
        )
        return [employee_orm_to_domain(row) for row in result.scalars().all()]

    async def find_by_id(self, id: uuid.UUID) -> Employee | None:
        orm = await self._get_active_orm(id)
        return employee_orm_to_domain(orm) if orm else None

    async def find_by_login_and_role(self, login: str, role: RoleName) -> Employee | None:
        result = await self._session.execute(
            select(EmployeeORM).where(
                EmployeeORM.login == login,
                EmployeeORM.role == role,
                EmployeeORM.deleted_at.is_(None),
            )
        )
        orm = result.scalar_one_or_none()
        return employee_orm_to_domain(orm) if orm else None

    async def is_login_taken(self, login: str, exclude_id: uuid.UUID | None = None) -> bool:
        query = select(EmployeeORM.id).where(
            EmployeeORM.login == login, EmployeeORM.deleted_at.is_(None)
        )
        if exclude_id is not None:
            query = query.where(EmployeeORM.id != exclude_id)
        result = await self._session.execute(query)
        return result.scalar_one_or_none() is not None

    async def create(self, input: EmployeeCreateInput) -> EmployeeOperationResult:
        if await self.is_login_taken(input.login):
            return EmployeeOperationResult(
                ok=False, reason="Этот логин уже используется другим сотрудником"
            )

        orm = EmployeeORM(
            full_name=input.full_name,
            login=input.login,
            role=input.role,
            store_id=input.store_id,
            phone=input.phone,
            permissions=[p.value for p in input.permissions],
            is_active=True,
        )
        self._session.add(orm)
        await self._session.flush()  # нужен orm.id до записи пароля

        await _credentials.set_password_hash(self._session, orm.id, hash_password(input.password))
        await self._session.commit()
        await self._session.refresh(orm)

        return EmployeeOperationResult(ok=True, employee=EmployeeRead.model_validate(orm))

    async def update(self, id: uuid.UUID, input: EmployeeUpdateInput) -> EmployeeOperationResult:
        orm = await self._get_active_orm(id)
        if orm is None:
            return EmployeeOperationResult(ok=False, reason="Сотрудник не найден")

        if input.login is not None and input.login != orm.login:
            if await self.is_login_taken(input.login, exclude_id=id):
                return EmployeeOperationResult(
                    ok=False, reason="Этот логин уже используется другим сотрудником"
                )
            orm.login = input.login

        if input.full_name is not None:
            orm.full_name = input.full_name
        if input.role is not None:
            orm.role = input.role
        if input.store_id is not None:
            orm.store_id = input.store_id
        if input.phone is not None:
            orm.phone = input.phone
        if input.permissions is not None:
            orm.permissions = [p.value for p in input.permissions]

        await self._session.commit()
        await self._session.refresh(orm)
        return EmployeeOperationResult(ok=True, employee=EmployeeRead.model_validate(orm))

    async def change_password(self, id: uuid.UUID, new_password: str) -> None:
        await _credentials.set_password_hash(self._session, id, hash_password(new_password))
        await self._session.commit()
        # Смена пароля = риск компрометации старого — выходим из всех сессий.
        await self._refresh_tokens.revoke_all(employee_id=id)

    async def verify_password(self, id: uuid.UUID, password: str) -> bool:
        password_hash = await _credentials.get_password_hash(self._session, id)
        if password_hash is None:
            return False
        return verify_password(password, password_hash)

    async def is_totp_enabled(self, id: uuid.UUID) -> bool:
        return await _credentials.is_totp_enabled(self._session, id)

    async def begin_totp_enrollment(self, id: uuid.UUID, secret: str) -> None:
        await _credentials.set_pending_totp_secret(self._session, id, secret)
        await self._session.commit()

    async def get_totp_secret(self, id: uuid.UUID) -> str | None:
        return await _credentials.get_totp_secret(self._session, id)

    async def confirm_totp_enrollment(self, id: uuid.UUID) -> None:
        await _credentials.confirm_totp_enrollment(self._session, id)
        await self._session.commit()

    async def disable_totp(self, id: uuid.UUID) -> None:
        await _credentials.disable_totp(self._session, id)
        await self._session.commit()

    async def delete(self, id: uuid.UUID) -> None:
        """Soft-delete (требование SoftDeleteMixin, см. Фазу B) + отзыв всех сессий."""
        orm = await self._get_active_orm(id)
        if orm is None:
            return
        orm.deleted_at = datetime.now(UTC)
        orm.is_active = False
        await self._session.commit()
        await self._refresh_tokens.revoke_all(employee_id=id)

    async def toggle_active(self, id: uuid.UUID) -> Employee:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise ValueError(f"Employee {id} not found")
        orm.is_active = not orm.is_active
        await self._session.commit()
        await self._session.refresh(orm)
        if not orm.is_active:
            await self._refresh_tokens.revoke_all(employee_id=id)
        return employee_orm_to_domain(orm)

    async def authenticate(self, login: str, password: str) -> EmployeeAuthResult:
        result = await self._session.execute(
            select(EmployeeORM).where(EmployeeORM.login == login, EmployeeORM.deleted_at.is_(None))
        )
        orm = result.scalar_one_or_none()
        if orm is None:
            return EmployeeAuthResult(ok=False, reason="Сотрудник с таким логином не найден")
        if not orm.is_active:
            return EmployeeAuthResult(ok=False, reason="Доступ заблокирован владельцем")

        password_hash = await _credentials.get_password_hash(self._session, orm.id)
        if password_hash is None or not verify_password(password, password_hash):
            return EmployeeAuthResult(ok=False, reason="Неверный пароль")

        if needs_rehash(password_hash):
            await _credentials.set_password_hash(self._session, orm.id, hash_password(password))

        orm.last_login_at = datetime.now(UTC)
        await self._session.commit()
        await self._session.refresh(orm)

        return EmployeeAuthResult(ok=True, employee=EmployeeRead.model_validate(orm))

    async def _get_active_orm(self, id: uuid.UUID) -> EmployeeORM | None:
        result = await self._session.execute(
            select(EmployeeORM).where(EmployeeORM.id == id, EmployeeORM.deleted_at.is_(None))
        )
        return result.scalar_one_or_none()
