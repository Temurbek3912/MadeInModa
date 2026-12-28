"""Зеркало `IReviewRepository.ts`."""

import uuid
from typing import Protocol

from app.domain.entities.review import Review
from app.schemas.review import ReviewCreateInput


class IReviewRepository(Protocol):
    async def find_by_product_id(self, product_id: uuid.UUID) -> list[Review]: ...

    async def create(self, input: ReviewCreateInput) -> Review: ...

    async def set_published(self, id: uuid.UUID, is_published: bool) -> Review: ...

    async def delete(self, id: uuid.UUID) -> None: ...
