"""
Favorites router — тонкий HTTP-слой над FavoriteService.

Полностью публичный: `customerId` сейчас anonymous client-side
идентификатор (см. докстринг `app/db/models/favorite.py`), не требует
аутентификации сотрудника — это покупательская функциональность.
"""

from uuid import UUID

from fastapi import APIRouter

from app.core.deps import FavoriteServiceDep

router = APIRouter(prefix="/favorites", tags=["favorites"])


@router.get("/{customer_id}", response_model=list[UUID], summary="Избранные товары покупателя")
async def list_favorites(customer_id: UUID, service: FavoriteServiceDep) -> list[UUID]:
    return await service.list_for_customer(customer_id)


@router.post(
    "/{customer_id}/{product_id}/toggle",
    response_model=dict[str, bool],
    summary="Добавить/убрать товар из избранного",
)
async def toggle_favorite(
    customer_id: UUID, product_id: UUID, service: FavoriteServiceDep
) -> dict[str, bool]:
    is_favorite = await service.toggle(customer_id, product_id)
    return {"isFavorite": is_favorite}
