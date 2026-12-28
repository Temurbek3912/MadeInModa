"""
Переиспользуемые миксины для ORM-моделей.

Решения, зафиксированные с пользователем:
- UUID как первичный ключ для ВСЕХ основных сущностей (требование 5).
  UUID генерируется на стороне Python (`default=uuid.uuid4`), не в БД —
  не требует расширения `pgcrypto`, переносимо между окружениями.
- Все даты — `TIMESTAMP WITH TIME ZONE` (требование 6: хранить в UTC).
  Postgres хранит timestamptz внутри ВСЕГДА в UTC независимо от session
  timezone — отображение в другом поясе влияет только на вывод, не на
  хранение. Контейнер Postgres дополнительно поднят с TZ=UTC (docker-compose).
- Soft-delete (`deleted_at`) подключается ТОЧЕЧНО — только к сущностям, где
  это бизнес-значимо (Product, Category, Order, Employee, Customer, Review,
  Store, Discount, Coupon), а не "везде" — там, где уже есть `is_active`
  (ProductVariant) или сущность — неизменяемый лог (ActivityLog, SalesRecord),
  повторное мягкое удаление избыточно.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column


class UUIDPrimaryKeyMixin:
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class SoftDeleteMixin:
    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=None
    )
