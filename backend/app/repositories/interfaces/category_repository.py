"""Зеркало `ICategoryRepository.ts`."""

import uuid
from typing import Protocol

from app.domain.entities.category import Category
from app.schemas.category import CategoryCreateInput, CategoryUpdateInput


class ICategoryRepository(Protocol):
    async def find_all(self) -> list[Category]: ...

    async def find_by_id(self, id: uuid.UUID) -> Category | None: ...

    async def find_by_slug(self, slug: str) -> Category | None: ...

    async def create(self, input: CategoryCreateInput) -> Category: ...

    async def update(self, id: uuid.UUID, input: CategoryUpdateInput) -> Category: ...

    async def delete(self, id: uuid.UUID) -> None:
        """
        Реализация (Фаза E) должна поднять `ConflictError`, если у категории
        ещё есть товары — то же правило, что уже зафиксировано на фронте.
        """
        ...
