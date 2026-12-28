"""
Реализация `ICouponRepository` на SQLAlchemy 2.0 (async).

`find_by_code` — регистронезависимый поиск (`func.upper(...)`), 1:1 порт
`c.code.toUpperCase() === code.toUpperCase()` из `LocalCouponRepository.ts`.
"""

from __future__ import annotations

import uuid

from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.db.models.discount import Coupon as CouponORM
from app.domain.entities.discount import Coupon
from app.schemas.discount import CouponCreateInput


def _orm_to_domain(orm: CouponORM) -> Coupon:
    return Coupon(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        code=orm.code,
        type=orm.type,
        value=orm.value,
        min_order_amount=orm.min_order_amount,
        max_uses_total=orm.max_uses_total,
        max_uses_per_customer=orm.max_uses_per_customer,
        used_count=orm.used_count,
        starts_at=orm.starts_at,
        ends_at=orm.ends_at,
        is_active=orm.is_active,
    )


class SQLAlchemyCouponRepository:
    """Реализует протокол `ICouponRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_all(self) -> list[Coupon]:
        result = await self._session.execute(
            select(CouponORM)
            .where(CouponORM.deleted_at.is_(None))
            .order_by(CouponORM.created_at.desc())
        )
        return [_orm_to_domain(row) for row in result.scalars().all()]

    async def find_by_code(self, code: str) -> Coupon | None:
        result = await self._session.execute(
            select(CouponORM).where(
                func.upper(CouponORM.code) == code.upper(), CouponORM.deleted_at.is_(None)
            )
        )
        orm = result.scalar_one_or_none()
        return _orm_to_domain(orm) if orm else None

    async def create(self, input: CouponCreateInput) -> Coupon:
        orm = CouponORM(
            code=input.code,
            type=input.type,
            value=input.value,
            min_order_amount=input.min_order_amount,
            max_uses_total=input.max_uses_total,
            max_uses_per_customer=input.max_uses_per_customer,
            used_count=0,
            starts_at=input.starts_at,
            ends_at=input.ends_at,
            is_active=True,
        )
        self._session.add(orm)
        await self._session.commit()
        await self._session.refresh(orm)
        return _orm_to_domain(orm)

    async def set_active(self, id: uuid.UUID, is_active: bool) -> Coupon:
        orm = await self._get_active_orm(id)
        orm.is_active = is_active
        await self._session.commit()
        await self._session.refresh(orm)
        return _orm_to_domain(orm)

    async def increment_usage_atomic(self, id: uuid.UUID) -> int | None:
        """
        Волна 1, п.1.3 техаудита: было `orm.used_count += 1; commit()` —
        классический lost update при параллельных запросах. Теперь —
        один условный `UPDATE ... WHERE used_count < max_uses_total
        RETURNING used_count`: под READ COMMITTED конкурентный `UPDATE`
        той же строки блокируется до коммита текущей транзакции и
        переоценивает `WHERE` заново по уже обновлённому значению, поэтому
        превышение `max_uses_total` физически невозможно даже при гонке.

        Намеренно НЕ коммитит — часть более крупной транзакции создания
        заказа (см. `OrderRepository.create()`).
        """
        result = await self._session.execute(
            update(CouponORM)
            .where(
                CouponORM.id == id,
                CouponORM.deleted_at.is_(None),
                or_(
                    CouponORM.max_uses_total.is_(None),
                    CouponORM.used_count < CouponORM.max_uses_total,
                ),
            )
            .values(used_count=CouponORM.used_count + 1)
            .returning(CouponORM.used_count)
        )
        return result.scalar_one_or_none()

    async def _get_active_orm(self, id: uuid.UUID) -> CouponORM:
        result = await self._session.execute(
            select(CouponORM).where(CouponORM.id == id, CouponORM.deleted_at.is_(None))
        )
        orm = result.scalar_one_or_none()
        if orm is None:
            raise NotFoundError(f"Купон {id} не найден")
        return orm
