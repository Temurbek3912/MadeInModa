"""Зеркало `Discount.ts`."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from app.domain.entities.shared import BaseEntity
from app.domain.enums import DiscountType


@dataclass(kw_only=True)
class Discount(BaseEntity):
    """Скидка на товар/категорию, не требует кода купона."""

    product_id: uuid.UUID | None  # None, если скидка на целую категорию
    category_id: uuid.UUID | None
    type: DiscountType
    value: int  # 20 (=20%) или 50000 (=50000 сум), зависит от type
    starts_at: datetime
    ends_at: datetime
    is_active: bool = True
    # 2026-08-11: NULL — ещё не применена к цене товара (ждёт starts_at).
    # См. докстринг DiscountService.reconcile_due_discounts — единственное
    # место, которое эту цену реально переставляет.
    applied_at: datetime | None = None


@dataclass(kw_only=True)
class Coupon(BaseEntity):
    """Код, который покупатель вводит сам в корзине."""

    code: str
    type: DiscountType
    value: int
    min_order_amount: int | None = None
    max_uses_total: int | None = None
    max_uses_per_customer: int | None = None
    used_count: int = 0
    starts_at: datetime
    ends_at: datetime
    is_active: bool = True


def is_coupon_valid(coupon: Coupon, order_amount: int, now: datetime | None = None) -> bool:
    now = now or datetime.now(UTC)
    if not coupon.is_active:
        return False
    if now < coupon.starts_at or now > coupon.ends_at:
        return False
    if coupon.max_uses_total is not None and coupon.used_count >= coupon.max_uses_total:
        return False
    return not (coupon.min_order_amount is not None and order_amount < coupon.min_order_amount)


def calculate_discount_amount(discount_type: DiscountType, value: int, base_amount: int) -> int:
    if discount_type == DiscountType.PERCENTAGE:
        return round(base_amount * (value / 100))
    return min(value, base_amount)
