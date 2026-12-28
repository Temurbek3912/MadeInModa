"""Зеркало `IStoreRepository.ts`."""

import uuid
from typing import Protocol

from app.domain.entities.store import Store
from app.schemas.store import StoreCreateInput, StoreUpdateInput


class IStoreRepository(Protocol):
    async def find_all(self) -> list[Store]: ...

    async def find_by_id(self, id: uuid.UUID) -> Store | None: ...

    async def create(self, input: StoreCreateInput) -> Store: ...

    async def update(self, id: uuid.UUID, input: StoreUpdateInput) -> Store: ...

    async def delete(self, id: uuid.UUID) -> None:
        """Soft-delete — тот же механизм, что и везде в проекте (SoftDeleteMixin)."""
        ...
