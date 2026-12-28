"""Зеркало `DiscountService.ts`."""

import uuid

from app.domain.entities.discount import Coupon, calculate_discount_amount, is_coupon_valid
from app.repositories.interfaces.discount_repository import ICouponRepository
from app.schemas.discount import CouponCreateInput, CouponValidationResult


class DiscountService:
    def __init__(self, coupon_repository: ICouponRepository) -> None:
        self._coupons = coupon_repository

    async def validate_coupon(self, code: str, order_amount: int) -> CouponValidationResult:
        coupon = await self._coupons.find_by_code(code)
        if coupon is None:
            return CouponValidationResult(ok=False, discount_amount=0, reason="Купон не найден")
        if not is_coupon_valid(coupon, order_amount):
            return CouponValidationResult(
                ok=False,
                discount_amount=0,
                reason="Купон недействителен или условия не выполнены",
            )

        discount_amount = calculate_discount_amount(coupon.type, coupon.value, order_amount)
        return CouponValidationResult(ok=True, discount_amount=discount_amount)

    async def list_coupons(self) -> list[Coupon]:
        return await self._coupons.find_all()

    async def create_coupon(self, input: CouponCreateInput) -> Coupon:
        return await self._coupons.create(input)

    async def set_coupon_active(self, id: uuid.UUID, is_active: bool) -> Coupon:
        return await self._coupons.set_active(id, is_active)
