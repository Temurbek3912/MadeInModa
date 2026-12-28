"""Зеркало `ICouponRepository.ts` + `DiscountService.ts`."""

import uuid
from datetime import datetime

from pydantic import Field

from app.domain.enums import DiscountType
from app.schemas.base import CamelModel


class CouponCreateInput(CamelModel):
    code: str = Field(max_length=50)  # coupons.code: String(50)
    type: DiscountType
    value: int
    min_order_amount: int | None = None
    max_uses_total: int | None = None
    max_uses_per_customer: int | None = None
    starts_at: datetime
    ends_at: datetime


class CouponDTO(CamelModel):
    id: uuid.UUID
    code: str
    type: DiscountType
    value: int
    min_order_amount: int | None = None
    max_uses_total: int | None = None
    max_uses_per_customer: int | None = None
    used_count: int
    starts_at: datetime
    ends_at: datetime
    is_active: bool
    created_at: datetime
    updated_at: datetime


class CouponValidationRequest(CamelModel):
    code: str
    order_amount: int


class CouponValidationResult(CamelModel):
    ok: bool
    discount_amount: int
    reason: str | None = None
