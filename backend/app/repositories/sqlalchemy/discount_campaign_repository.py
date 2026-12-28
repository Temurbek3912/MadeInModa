"""Реализация `IDiscountCampaignRepository` на SQLAlchemy 2.0 (async)."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.db.models.discount import Discount as DiscountORM
from app.domain.entities.discount import Discount
from app.domain.enums import DiscountType
from app.schemas.discount_campaign import DiscountUpdateInput


def _to_domain(orm: DiscountORM) -> Discount:
    return Discount(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        product_id=orm.product_id,
        category_id=orm.category_id,
        type=orm.type,
        value=orm.value,
        starts_at=orm.starts_at,
        ends_at=orm.ends_at,
        is_active=orm.is_active,
        applied_at=orm.applied_at,
    )


class SQLAlchemyDiscountCampaignRepository:
    """Реализует протокол `IDiscountCampaignRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def _base_query(self) -> Select[Any]:
        # 2026-08-11: deleted_at (SoftDeleteMixin) — история акций (в т.ч.
        # уже откаченных, is_active=False) сохраняется в БД, но "удалённые"
        # (жёсткий delete через API — см. DiscountService.remove) не должны
        # всплывать нигде.
        return select(DiscountORM).where(DiscountORM.deleted_at.is_(None))

    async def find_all(self) -> list[Discount]:
        result = await self._session.execute(
            self._base_query().order_by(DiscountORM.starts_at.desc())
        )
        return [_to_domain(row) for row in result.scalars().all()]

    async def find_by_id(self, id: uuid.UUID) -> Discount | None:
        result = await self._session.execute(self._base_query().where(DiscountORM.id == id))
        orm = result.scalar_one_or_none()
        return _to_domain(orm) if orm else None

    async def create_for_product(
        self,
        product_id: uuid.UUID,
        type: DiscountType,
        value: int,
        starts_at: datetime,
        ends_at: datetime,
    ) -> Discount:
        orm = DiscountORM(
            product_id=product_id,
            category_id=None,
            type=type,
            value=value,
            starts_at=starts_at,
            ends_at=ends_at,
            is_active=True,
            applied_at=None,
        )
        self._session.add(orm)
        await self._session.commit()
        await self._session.refresh(orm)
        return _to_domain(orm)

    async def create_for_category(
        self,
        category_id: uuid.UUID,
        type: DiscountType,
        value: int,
        starts_at: datetime,
        ends_at: datetime,
    ) -> Discount:
        orm = DiscountORM(
            product_id=None,
            category_id=category_id,
            type=type,
            value=value,
            starts_at=starts_at,
            ends_at=ends_at,
            is_active=True,
            applied_at=None,
        )
        self._session.add(orm)
        await self._session.commit()
        await self._session.refresh(orm)
        return _to_domain(orm)

    async def update(self, id: uuid.UUID, input: DiscountUpdateInput) -> Discount:
        orm = await self._session.get(DiscountORM, id)
        if orm is None or orm.deleted_at is not None:
            raise NotFoundError(f"Скидка {id} не найдена")
        orm.type = input.type
        orm.value = input.value
        orm.starts_at = input.starts_at
        orm.ends_at = input.ends_at
        orm.is_active = input.is_active
        await self._session.commit()
        await self._session.refresh(orm)
        return _to_domain(orm)

    async def delete(self, id: uuid.UUID) -> None:
        orm = await self._session.get(DiscountORM, id)
        if orm is None or orm.deleted_at is not None:
            raise NotFoundError(f"Скидка {id} не найдена")
        orm.deleted_at = datetime.now(orm.starts_at.tzinfo)
        await self._session.commit()

    async def find_due_to_apply(self, now: datetime) -> list[Discount]:
        result = await self._session.execute(
            self._base_query().where(
                DiscountORM.is_active.is_(True),
                DiscountORM.applied_at.is_(None),
                DiscountORM.starts_at <= now,
            )
        )
        return [_to_domain(row) for row in result.scalars().all()]

    async def find_due_to_revert(self, now: datetime) -> list[Discount]:
        result = await self._session.execute(
            self._base_query().where(
                DiscountORM.is_active.is_(True),
                DiscountORM.applied_at.isnot(None),
                DiscountORM.ends_at <= now,
            )
        )
        return [_to_domain(row) for row in result.scalars().all()]

    async def mark_applied(self, id: uuid.UUID, applied_at: datetime) -> None:
        orm = await self._session.get(DiscountORM, id)
        if orm is not None:
            orm.applied_at = applied_at
            await self._session.commit()

    async def mark_reverted(self, id: uuid.UUID) -> None:
        orm = await self._session.get(DiscountORM, id)
        if orm is not None:
            orm.is_active = False
            await self._session.commit()
