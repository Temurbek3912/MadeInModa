"""Зеркало `IReviewRepository.ts`."""

import uuid
from datetime import datetime

from pydantic import Field

from app.schemas.base import CamelModel


class ReviewCreateInput(CamelModel):
    product_id: uuid.UUID
    customer_id: uuid.UUID
    customer_name: str = Field(max_length=255)  # reviews.customer_name: String(255)
    rating: int = Field(ge=1, le=5)
    comment: str  # reviews.comment: Text — без ограничения в БД


class ReviewDTO(CamelModel):
    """
    Интеграция frontend+backend (2026-07): `customer_id` теперь ВКЛЮЧЁН в
    ответ — раньше был сознательно скрыт (см. историю теста
    `test_anonymous_review_creation_succeeds`, "приватность — id не
    отдаётся в ответе"), но domain-тип `Review` на фронте требует
    `customerId` как ОБЯЗАТЕЛЬНОЕ поле (используется, например, чтобы
    подсветить "мои отзывы" в UI). Пересмотр обоснован: `customer_id` и
    так не секрет в этой системе — тот же ID открыто передаётся в URL
    `GET /favorites/{customer_id}` и `POST /favorites/{customer_id}/{...}`,
    так что скрывать его именно здесь давало не реальную приватность, а
    ложное ощущение таковой.
    """

    id: uuid.UUID
    product_id: uuid.UUID
    customer_id: uuid.UUID
    customer_name: str
    rating: int
    comment: str
    is_published: bool
    created_at: datetime
    updated_at: datetime
