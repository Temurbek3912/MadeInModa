"""ORM-модели магазина. Зеркало `Store.ts`."""

from __future__ import annotations

import uuid

from sqlalchemy import Boolean, Float, ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.db.sa_enums import LocaleType
from app.domain.enums import Locale


class Store(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "stores"

    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    phone: Mapped[str] = mapped_column(String(32), nullable=False)
    contact_person: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    translations: Mapped[list[StoreTranslation]] = relationship(
        back_populates="store", cascade="all, delete-orphan", lazy="selectin"
    )


class StoreTranslation(Base):
    __tablename__ = "store_translations"
    __table_args__ = (UniqueConstraint("store_id", "locale", name="uq_store_translation"),)

    store_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("stores.id", ondelete="CASCADE"), primary_key=True
    )
    locale: Mapped[Locale] = mapped_column(LocaleType, primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    address: Mapped[str] = mapped_column(String(500), nullable=False)
    city: Mapped[str] = mapped_column(String(255), nullable=False)
    hours: Mapped[str] = mapped_column(String(255), nullable=False, default="")

    store: Mapped[Store] = relationship(back_populates="translations")
