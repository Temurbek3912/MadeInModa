"""
ORM-модель избранного. Зеркало `Favorite.ts`.

Сознательно НЕ использует `UUIDPrimaryKeyMixin`: это закрывает технический
долг #3 фронтенда (`Favorite` без `id`, дублирующиеся записи в localStorage).
Составной PK `(customer_id, product_id)` на уровне БД физически не позволяет
добавить один товар в избранное дважды — не нужна дополнительная проверка
"уже существует?" перед вставкой.

`customer_id` НЕ является внешним ключом на `customers.id` — та же причина,
что и у `Review.customer_id` (см. докстринг `app/db/models/review.py`):
на фронте это сейчас анонимный client-side идентификатор из localStorage,
не привязанный к реальному аккаунту, до появления полноценной регистрации
покупателей.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Favorite(Base):
    __tablename__ = "favorites"

    customer_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True)
    product_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("products.id", ondelete="CASCADE"), primary_key=True
    )
    added_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
