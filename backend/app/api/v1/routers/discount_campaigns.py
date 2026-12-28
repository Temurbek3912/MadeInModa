"""
Discounts router — тонкий HTTP-слой над DiscountCampaignService.

Весь CRUD под PRODUCTS_MANAGE (не SETTINGS_MANAGE — это управление ценами
товаров, а не настройками сайта). `GET` сначала сверяет due-скидки
(`reconcile_due_discounts`), чтобы админ в списке видел актуальное
`appliedAt`/цены, а не устаревшее состояние до следующего тика фонового
цикла (см. app/main.py lifespan).
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.deps import CurrentUser, DiscountCampaignServiceDep, require_permission
from app.domain.enums import Permission
from app.schemas.discount_campaign import DiscountCreateInput, DiscountDTO, DiscountUpdateInput

router = APIRouter(prefix="/discounts", tags=["discounts"])

_ManageAuth = Annotated[CurrentUser, Depends(require_permission(Permission.PRODUCTS_MANAGE))]


@router.get("", response_model=list[DiscountDTO], summary="Список плановых скидок")
async def list_discounts(
    service: DiscountCampaignServiceDep, current_user: _ManageAuth
) -> list[DiscountDTO]:
    await service.reconcile_due_discounts()
    return await service.list_all()


@router.post(
    "",
    response_model=list[DiscountDTO],
    status_code=status.HTTP_201_CREATED,
    summary="Создать скидку на один или несколько товаров",
)
async def create_discounts(
    body: DiscountCreateInput, service: DiscountCampaignServiceDep, current_user: _ManageAuth
) -> list[DiscountDTO]:
    return await service.create(body, actor_id=current_user.id, actor_name=current_user.full_name)


@router.patch("/{id}", response_model=DiscountDTO, summary="Изменить скидку")
async def update_discount(
    id: UUID,
    body: DiscountUpdateInput,
    service: DiscountCampaignServiceDep,
    current_user: _ManageAuth,
) -> DiscountDTO:
    return await service.update(
        id, body, actor_id=current_user.id, actor_name=current_user.full_name
    )


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT, summary="Отменить скидку")
async def delete_discount(
    id: UUID, service: DiscountCampaignServiceDep, current_user: _ManageAuth
) -> None:
    await service.remove(id, actor_id=current_user.id, actor_name=current_user.full_name)
