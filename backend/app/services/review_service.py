"""Зеркало `ReviewService.ts`."""

from __future__ import annotations

import uuid

from app.domain.entities.review import Review, calculate_average_rating
from app.domain.enums import ActivityAction, ActivityEntityType
from app.repositories.interfaces.review_repository import IReviewRepository
from app.schemas.review import ReviewCreateInput
from app.services.activity_log_service import ActivityLogService


class ReviewService:
    def __init__(
        self,
        review_repository: IReviewRepository,
        activity_log: ActivityLogService,
    ) -> None:
        self._reviews = review_repository
        self._activity_log = activity_log

    async def list_for_product(self, product_id: uuid.UUID) -> list[Review]:
        reviews = await self._reviews.find_by_product_id(product_id)
        return [r for r in reviews if r.is_published]

    async def average_rating(self, product_id: uuid.UUID) -> float:
        reviews = await self._reviews.find_by_product_id(product_id)
        # calculate_average_rating сама фильтрует is_published — см. domain-слой.
        return calculate_average_rating(reviews)

    async def create(self, input: ReviewCreateInput) -> Review:
        """Публичное действие покупателя — без ActivityLog (см. `OrderService.create`)."""
        return await self._reviews.create(input)

    async def moderate(
        self, id: uuid.UUID, is_published: bool, *, actor_id: uuid.UUID, actor_name: str
    ) -> Review:
        review = await self._reviews.set_published(id, is_published)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.PRODUCT,  # отзыв — контент товара, та же категория прав
            entity_id=review.product_id,
            entity_label=f"Отзыв от {review.customer_name}",
            action=ActivityAction.STATUS_CHANGE,
            employee_id=actor_id,
            employee_name=actor_name,
            field="review.is_published",
            new_value=str(is_published),
        )
        return review

    async def remove(self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str) -> None:
        await self._reviews.delete(id)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.PRODUCT,
            entity_id=id,
            entity_label="Отзыв удалён",
            action=ActivityAction.DELETE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
