"""
Реализация `ISalesRecordRepository` на SQLAlchemy 2.0 (async).

См. докстринг `app/schemas/sales_record.py` и `ISalesRecordRepository` —
здесь резолвятся `product_name_snapshot`/`size`/`color_name` из актуального
`ProductVariant`, `store_name_snapshot` — из `Store`, `employee_id`/
`employee_name_snapshot` приходят параметром от вызывающего сервиса
(авторизованный сотрудник), не из клиентского ввода.
"""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.db.models.product import ProductTranslation, ProductVariant
from app.db.models.sales_record import SalesRecord as SalesRecordORM
from app.db.models.store import StoreTranslation
from app.domain.entities.sales_record import SalesRecord
from app.domain.enums import DEFAULT_LOCALE
from app.schemas.sales_record import SalesRecordCreateInput


def _orm_to_domain(orm: SalesRecordORM) -> SalesRecord:
    return SalesRecord(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        product_id=orm.product_id,
        variant_id=orm.variant_id,
        product_name_snapshot=orm.product_name_snapshot,
        size=orm.size,
        color_name=orm.color_name,
        quantity=orm.quantity,
        unit_price=orm.unit_price,
        store_id=orm.store_id,
        store_name_snapshot=orm.store_name_snapshot,
        employee_id=orm.employee_id,
        employee_name_snapshot=orm.employee_name_snapshot,
    )


class SQLAlchemySalesRecordRepository:
    """Реализует протокол `ISalesRecordRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_all(self) -> list[SalesRecord]:
        result = await self._session.execute(
            select(SalesRecordORM).order_by(SalesRecordORM.created_at.desc())
        )
        return [_orm_to_domain(row) for row in result.scalars().all()]

    async def create(
        self, input: SalesRecordCreateInput, *, employee_id: uuid.UUID, employee_name: str
    ) -> SalesRecord:
        variant = await self._session.get(ProductVariant, input.variant_id)
        if variant is None or variant.product_id != input.product_id:
            raise NotFoundError(f"Вариант товара {input.variant_id} не найден")

        name_result = await self._session.execute(
            select(ProductTranslation.name).where(
                ProductTranslation.product_id == input.product_id,
                ProductTranslation.locale == DEFAULT_LOCALE,
            )
        )
        product_name = name_result.scalar_one_or_none() or ""

        store_name_result = await self._session.execute(
            select(StoreTranslation.name).where(
                StoreTranslation.store_id == input.store_id,
                StoreTranslation.locale == DEFAULT_LOCALE,
            )
        )
        store_name = store_name_result.scalar_one_or_none()
        if store_name is None:
            raise NotFoundError(f"Магазин {input.store_id} не найден")

        orm = SalesRecordORM(
            product_id=input.product_id,
            variant_id=input.variant_id,
            product_name_snapshot=product_name,
            size=variant.size,
            color_name=variant.color_name,
            quantity=input.quantity,
            unit_price=input.unit_price,
            store_id=input.store_id,
            store_name_snapshot=store_name,
            employee_id=employee_id,
            employee_name_snapshot=employee_name,
        )
        self._session.add(orm)
        await self._session.commit()
        await self._session.refresh(orm)
        return _orm_to_domain(orm)
