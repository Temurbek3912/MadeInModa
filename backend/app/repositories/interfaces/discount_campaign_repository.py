"""
Зеркало `IDiscountCampaignRepository.ts`.

Отдельно от `ICouponRepository` (discount_repository.py) — это скидки,
применяемые автоматически по товару/сроку, без кода купона (см. докстринг
`domain/entities/discount.py::Discount`).
"""

import uuid
from datetime import datetime
from typing import Protocol

from app.domain.entities.discount import Discount
from app.domain.enums import DiscountType
from app.schemas.discount_campaign import DiscountUpdateInput


class IDiscountCampaignRepository(Protocol):
    async def find_all(self) -> list[Discount]: ...

    async def find_by_id(self, id: uuid.UUID) -> Discount | None: ...

    async def create_for_product(
        self,
        product_id: uuid.UUID,
        type: DiscountType,
        value: int,
        starts_at: datetime,
        ends_at: datetime,
    ) -> Discount: ...

    async def create_for_category(
        self,
        category_id: uuid.UUID,
        type: DiscountType,
        value: int,
        starts_at: datetime,
        ends_at: datetime,
    ) -> Discount:
        """
        22.08.2026: одна строка `Discount` на всю категорию (не по строке
        на товар — состав категории живой, см. докстринг DiscountCreateInput).
        """
        ...

    async def update(self, id: uuid.UUID, input: DiscountUpdateInput) -> Discount: ...

    async def delete(self, id: uuid.UUID) -> None: ...

    async def find_due_to_apply(self, now: datetime) -> list[Discount]:
        """`is_active=True AND applied_at IS NULL AND starts_at <= now`."""
        ...

    async def find_due_to_revert(self, now: datetime) -> list[Discount]:
        """`is_active=True AND applied_at IS NOT NULL AND ends_at <= now`."""
        ...

    async def mark_applied(self, id: uuid.UUID, applied_at: datetime) -> None: ...

    async def mark_reverted(self, id: uuid.UUID) -> None:
        """Откат = деактивация (`is_active=False`) — история акции остаётся, не удаляется."""
        ...
