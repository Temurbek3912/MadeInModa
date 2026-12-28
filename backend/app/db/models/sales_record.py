"""ORM-модель офлайн-продажи (POS). Зеркало `SalesRecord.ts`."""

from __future__ import annotations

import uuid

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.mixins import TimestampMixin, UUIDPrimaryKeyMixin


class SalesRecord(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """
    Запись о факте офлайн-продажи. Без soft-delete — это бухгалтерски значимый
    исторический факт (как и ActivityLog), его не "удаляют", его можно только
    скорректировать новой компенсирующей записью (бизнес-правило для Фазы E).
    """

    __tablename__ = "sales_records"

    product_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("products.id"), nullable=False, index=True
    )
    variant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("product_variants.id"), nullable=False, index=True
    )
    product_name_snapshot: Mapped[str] = mapped_column(String(500), nullable=False)
    size: Mapped[str] = mapped_column(String(50), nullable=False)
    color_name: Mapped[str] = mapped_column(String(100), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[int] = mapped_column(Integer, nullable=False)
    store_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("stores.id"), nullable=False, index=True
    )
    store_name_snapshot: Mapped[str] = mapped_column(String(255), nullable=False)
    employee_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("employees.id"), nullable=False, index=True
    )
    employee_name_snapshot: Mapped[str] = mapped_column(String(255), nullable=False)
