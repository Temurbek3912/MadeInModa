"""
Coupons router — тонкий HTTP-слой над DiscountService.

`POST /validate` — публичный: проверка кода купона происходит во время
чекаута покупателем, до/во время оформления заказа, не требует
аутентификации сотрудника.

Решение по правам на управление купонами: на фронте нет админ-панели для
купонов вообще (не найдено `CouponsView.tsx` или аналога), поэтому явно
назначенного Permission не было. Использую `ORDERS_MANAGE` — купон
напрямую влияет на сумму заказа, та же категория прав, что и управление
самими заказами.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.deps import CouponServiceDep, CurrentUser, require_permission
from app.domain.enums import Permission
from app.schemas.discount import (
    CouponCreateInput,
    CouponDTO,
    CouponValidationRequest,
    CouponValidationResult,
)

router = APIRouter(prefix="/coupons", tags=["coupons"])


@router.post(
    "/validate", response_model=CouponValidationResult, summary="Проверить купон (публичный)"
)
async def validate_coupon(
    body: CouponValidationRequest, service: CouponServiceDep
) -> CouponValidationResult:
    return await service.validate_coupon(body.code, body.order_amount)


@router.get("", response_model=list[CouponDTO], summary="Список купонов")
async def list_coupons(
    service: CouponServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.ORDERS_MANAGE))],
) -> list[CouponDTO]:
    coupons = await service.list_coupons()
    return [CouponDTO.model_validate(c) for c in coupons]


@router.post(
    "",
    response_model=CouponDTO,
    status_code=status.HTTP_201_CREATED,
    summary="Создать купон",
)
async def create_coupon(
    body: CouponCreateInput,
    service: CouponServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.ORDERS_MANAGE))],
) -> CouponDTO:
    coupon = await service.create_coupon(body)
    return CouponDTO.model_validate(coupon)


@router.patch("/{id}/active", response_model=CouponDTO, summary="Включить/выключить купон")
async def set_coupon_active(
    id: UUID,
    is_active: bool,
    service: CouponServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.ORDERS_MANAGE))],
) -> CouponDTO:
    coupon = await service.set_coupon_active(id, is_active)
    return CouponDTO.model_validate(coupon)
