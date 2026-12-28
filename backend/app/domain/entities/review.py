"""Зеркало `Review.ts`."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Literal

from app.domain.entities.shared import BaseEntity

Rating = Literal[1, 2, 3, 4, 5]


@dataclass(kw_only=True)
class Review(BaseEntity):
    product_id: uuid.UUID
    customer_id: uuid.UUID
    customer_name: str  # снимок имени на момент отзыва
    rating: Rating
    comment: str
    is_published: bool = False  # требует модерации


def calculate_average_rating(reviews: list[Review]) -> float:
    published = [r for r in reviews if r.is_published]
    if not published:
        return 0.0
    return sum(r.rating for r in published) / len(published)
