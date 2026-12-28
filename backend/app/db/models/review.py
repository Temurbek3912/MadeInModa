"""
ORM-модель отзыва. Зеркало `Review.ts`.

`customer_id` НЕ является внешним ключом на `customers.id` — сознательное
решение, а не недосмотр. На фронте (`useFavorites.ts`, аналогичная логика
применима и к отзывам) `customerId` сейчас — анонимный client-side
идентификатор (`anon_${Date.now()}_${random}`), хранится в localStorage,
не привязан ни к какому реальному аккаунту: "До появления настоящей
регистрации покупателей используем анонимный device-scoped идентификатор
... После подключения backend с настоящими аккаунтами этот id заменяется
на customer.id из сессии — сигнатура метода не меняется". Требовать
реальную строку в `customers` для каждого такого id физически невозможно
без полноценной регистрации покупателей (вне объёма текущей фазы) — FK
здесь просто отклонял бы каждый запрос. Колонка остаётся индексированным
UUID; FK можно будет добавить отдельной миграцией, когда появится Customer
auth.
"""

from __future__ import annotations

import uuid

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.mixins import SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin


class Review(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "reviews"
    __table_args__ = (CheckConstraint("rating BETWEEN 1 AND 5", name="ck_review_rating_range"),)

    product_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("products.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    customer_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), nullable=False, index=True
    )
    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)  # снимок имени
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
