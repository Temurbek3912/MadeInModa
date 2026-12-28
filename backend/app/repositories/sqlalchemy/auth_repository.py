"""
Реализация `IAuthRepository` (вход владельца) на SQLAlchemy 2.0 (async).

`LocalAuthRepository.ts` хранил пароль владельца захардкоженным прямо в коде
(`OWNER_CREDENTIALS`) — явно помеченный `TODO BACKEND`. Здесь это заменяется
на честный запрос к `employees`, отфильтрованный по `role == owner`:
владелец — обычная строка в этой таблице (подтверждённое решение), создаётся
не кодом, а отдельным административным шагом (сид-скрипт, Фаза G).

Вход НЕ ищет владельца просто "первого с role=owner" — сверяется ещё и login,
поэтому если владельцев в системе несколько (например, совладельцы), каждый
входит своим логином.
"""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password, needs_rehash, verify_password
from app.db.models.employee import Employee as EmployeeORM
from app.domain.enums import RoleName
from app.repositories.sqlalchemy import _credentials
from app.schemas.auth import OwnerAuthResult


class SQLAlchemyAuthRepository:
    """Реализует протокол `IAuthRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def owner_login(self, login: str, password: str) -> OwnerAuthResult:
        result = await self._session.execute(
            select(EmployeeORM).where(
                EmployeeORM.login == login,
                EmployeeORM.role == RoleName.OWNER,
                EmployeeORM.deleted_at.is_(None),
                EmployeeORM.is_active.is_(True),
            )
        )
        orm = result.scalar_one_or_none()
        if orm is None:
            return OwnerAuthResult(ok=False)

        password_hash = await _credentials.get_password_hash(self._session, orm.id)
        if password_hash is None or not verify_password(password, password_hash):
            return OwnerAuthResult(ok=False)

        if needs_rehash(password_hash):
            await _credentials.set_password_hash(self._session, orm.id, hash_password(password))
            await self._session.commit()

        return OwnerAuthResult(ok=True, owner_name=orm.full_name)
