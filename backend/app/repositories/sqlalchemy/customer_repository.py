"""
Реализация `ICustomerRepository` на SQLAlchemy 2.0 (async).

Значительно проще employee_repository.py — нет пароля, нет Argon2id, нет
Redis-отзыва при деактивации (у покупателя пока даже нет is_active/бана —
вне текущего объёма). Единственный секрет, который мы вообще не храним, —
Google уже подтвердил личность на этапе выпуска ID-токена.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.customer import Customer as CustomerORM
from app.domain.entities.customer import Customer
from app.repositories.interfaces.customer_repository import GoogleProfile
from app.repositories.sqlalchemy.mappers import customer_orm_to_domain


class SQLAlchemyCustomerRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_by_id(self, id: uuid.UUID) -> Customer | None:
        orm = await self._session.get(CustomerORM, id)
        if orm is None or orm.deleted_at is not None:
            return None
        return customer_orm_to_domain(orm)

    async def find_by_google_sub(self, google_sub: str) -> Customer | None:
        result = await self._session.execute(
            select(CustomerORM).where(
                CustomerORM.google_sub == google_sub, CustomerORM.deleted_at.is_(None)
            )
        )
        orm = result.scalar_one_or_none()
        return customer_orm_to_domain(orm) if orm else None

    async def find_by_email(self, email: str) -> Customer | None:
        result = await self._session.execute(
            select(CustomerORM).where(CustomerORM.email == email, CustomerORM.deleted_at.is_(None))
        )
        orm = result.scalar_one_or_none()
        return customer_orm_to_domain(orm) if orm else None

    async def create_from_google(self, profile: GoogleProfile) -> Customer:
        now = datetime.now(UTC)
        orm = CustomerORM(
            full_name=profile.full_name,
            email=profile.email,
            google_sub=profile.sub,
            avatar_url=profile.avatar_url,
            last_login_at=now,
        )
        self._session.add(orm)
        await self._session.commit()
        await self._session.refresh(orm)
        return customer_orm_to_domain(orm)

    async def link_google_account(self, customer_id: uuid.UUID, profile: GoogleProfile) -> Customer:
        orm = await self._session.get(CustomerORM, customer_id)
        if orm is None:
            raise ValueError(f"Customer {customer_id} not found")
        orm.google_sub = profile.sub
        # Аватарка Google — только если своей ещё не было (не перетираем то,
        # что покупатель мог загрузить сам в будущем, вне текущего объёма).
        if not orm.avatar_url:
            orm.avatar_url = profile.avatar_url
        orm.last_login_at = datetime.now(UTC)
        await self._session.commit()
        await self._session.refresh(orm)
        return customer_orm_to_domain(orm)

    async def touch_last_login(self, id: uuid.UUID) -> None:
        orm = await self._session.get(CustomerORM, id)
        if orm is not None:
            orm.last_login_at = datetime.now(UTC)
            await self._session.commit()

    async def set_telegram_link_token(self, customer_id: uuid.UUID, token: str) -> None:
        orm = await self._session.get(CustomerORM, customer_id)
        if orm is None:
            raise ValueError(f"Customer {customer_id} not found")
        orm.telegram_link_token = token
        await self._session.commit()

    async def find_by_telegram_link_token(self, token: str) -> Customer | None:
        result = await self._session.execute(
            select(CustomerORM).where(
                CustomerORM.telegram_link_token == token, CustomerORM.deleted_at.is_(None)
            )
        )
        orm = result.scalar_one_or_none()
        return customer_orm_to_domain(orm) if orm else None

    async def link_telegram_chat(self, customer_id: uuid.UUID, chat_id: str) -> Customer:
        orm = await self._session.get(CustomerORM, customer_id)
        if orm is None:
            raise ValueError(f"Customer {customer_id} not found")
        orm.telegram_chat_id = chat_id
        orm.telegram_link_token = None  # одноразовый — использованный токен больше не годится
        await self._session.commit()
        await self._session.refresh(orm)
        return customer_orm_to_domain(orm)
