"""Зеркало `FavoriteServiceClass` (определён в ReviewService.ts вместе с ReviewService)."""

import uuid

from app.repositories.interfaces.favorite_repository import IFavoriteRepository


class FavoriteService:
    def __init__(self, favorite_repository: IFavoriteRepository) -> None:
        self._favorites = favorite_repository

    async def list_for_customer(self, customer_id: uuid.UUID) -> list[uuid.UUID]:
        return await self._favorites.find_by_customer_id(customer_id)

    async def toggle(self, customer_id: uuid.UUID, product_id: uuid.UUID) -> bool:
        return await self._favorites.toggle(customer_id, product_id)
