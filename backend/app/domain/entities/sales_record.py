"""Зеркало `SalesRecord.ts`."""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from app.domain.entities.shared import BaseEntity


@dataclass(kw_only=True)
class SalesRecord(BaseEntity):
    """
    Офлайн-продажа в магазине (POS), фиксируется продавцом вручную.
    НЕ то же самое, что Order (заказ с сайта). Снимки имени товара/магазина/
    сотрудника хранятся прямо в записи — это исторический факт продажи,
    который не должен меняться, если товар/магазин/сотрудника переименуют.
    """

    product_id: uuid.UUID
    variant_id: uuid.UUID
    product_name_snapshot: str
    size: str
    color_name: str
    quantity: int
    unit_price: int
    store_id: uuid.UUID
    store_name_snapshot: str
    employee_id: uuid.UUID
    employee_name_snapshot: str
