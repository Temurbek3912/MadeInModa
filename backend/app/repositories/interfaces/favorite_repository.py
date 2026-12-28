"""Зеркало `IFavoriteRepository.ts`."""

import uuid
from typing import Protocol


class IFavoriteRepository(Protocol):
    async def find_by_customer_id(self, customer_id: uuid.UUID) -> list[uuid.UUID]:
        """Возвращает список product_id."""
        ...

    async def toggle(self, customer_id: uuid.UUID, product_id: uuid.UUID) -> bool:
        """Возвращает новое состояние: True = добавлено в избранное."""
        ...
