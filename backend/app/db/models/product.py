"""
ORM-модели товара. Зеркало `Product.ts` + решение "Translation через отдельные
таблицы" (не JSONB) — отдельная таблица на каждый переводимый набор полей.

`lazy="selectin"` на коллекциях variants/images/translations: страница товара
почти всегда нуждается во всех них сразу, а в async SQLAlchemy ленивая
подгрузка по умолчанию (`lazy="select"`) требует ручного `await` в контексте,
которого у обычного atribute-access нет — `selectin` подгружает их отдельным
батч-запросом сразу при основном select, без `MissingGreenlet`-ошибок и без
необходимости каждый раз явно писать `selectinload(...)` в репозитории.
"""

from __future__ import annotations

import uuid
from typing import TYPE_CHECKING, Any

from sqlalchemy import Boolean, Computed, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, TSVECTOR
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.db.sa_enums import LocaleType, ProductStatusType, SeasonType, VariantAvailabilityType
from app.domain.enums import Locale, ProductStatus, Season, VariantAvailability

if TYPE_CHECKING:
    from app.db.models.category import Category


class Product(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "products"

    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    category_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("categories.id"), nullable=False, index=True
    )
    brand: Mapped[str] = mapped_column(String(255), nullable=False)
    base_price: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[ProductStatus] = mapped_column(
        ProductStatusType, nullable=False, default=ProductStatus.DRAFT
    )
    is_new: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_trending: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    season: Mapped[Season] = mapped_column(SeasonType, nullable=False)
    tags: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False, default=list)

    category: Mapped[Category] = relationship(back_populates="products", lazy="joined")
    translations: Mapped[list[ProductTranslation]] = relationship(
        back_populates="product", cascade="all, delete-orphan", lazy="selectin"
    )
    seo: Mapped[list[ProductSeoTranslation]] = relationship(
        back_populates="product", cascade="all, delete-orphan", lazy="selectin"
    )
    variants: Mapped[list[ProductVariant]] = relationship(
        back_populates="product", cascade="all, delete-orphan", lazy="selectin"
    )
    images: Mapped[list[ProductImage]] = relationship(
        back_populates="product",
        cascade="all, delete-orphan",
        lazy="selectin",
        foreign_keys="ProductImage.product_id",
    )


class ProductTranslation(Base):
    """Аналог `Translation<ProductTranslationFields>`. Составной PK, не отдельная сущность."""

    __tablename__ = "product_translations"
    __table_args__ = (UniqueConstraint("product_id", "locale", name="uq_product_translation"),)

    product_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("products.id", ondelete="CASCADE"), primary_key=True
    )
    locale: Mapped[Locale] = mapped_column(LocaleType, primary_key=True)
    name: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # 2026-07, фаза 1 п.6 бэклога: состав ткани / инструкция по уходу —
    # per-товар, per-локаль (как и description выше). nullable=False +
    # default="" — как и у description, чтобы ~10 000 существующих товаров
    # не сломались отсутствием значения; заполняется владельцем постепенно.
    composition: Mapped[str] = mapped_column(Text, nullable=False, default="")
    care_instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # Волна 3, п.D.1 техаудита от 2026-07-06: полнотекстовый поиск — Postgres
    # генерирует и хранит это поле сам (GENERATED ALWAYS ... STORED), в ORM
    # оно доступно только для ЧТЕНИЯ/фильтрации (`@@`), никогда не
    # записывается напрямую — `Computed(...)` говорит SQLAlchemy не включать
    # колонку в INSERT/UPDATE (иначе Postgres отверг бы попытку записи в
    # generated column ошибкой). `'simple'` text search config — без
    # языкового стемминга: контент трёхъязычный (ru/uz/en), у Postgres нет
    # встроенной конфигурации для узбекского, а стемминг на смеси языков
    # ломает больше совпадений, чем добавляет.
    #
    # 2026-07, фаза 1 п.6 бэклога: composition/care_instructions добавлены в
    # индекс той же миграцией, что добавила сами колонки — покупатель,
    # ищущий "хлопок"/"шерсть", находит товары по составу ткани, а не
    # только по названию/описанию.
    search_vector: Mapped[Any] = mapped_column(
        TSVECTOR,
        Computed(
            "to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(description, '') "
            "|| ' ' || coalesce(composition, '') || ' ' || coalesce(care_instructions, ''))",
            persisted=True,
        ),
        nullable=True,
    )

    product: Mapped[Product] = relationship(back_populates="translations")


class ProductSeoTranslation(Base):
    """Аналог `SeoTranslation` для Product."""

    __tablename__ = "product_seo_translations"
    __table_args__ = (UniqueConstraint("product_id", "locale", name="uq_product_seo_translation"),)

    product_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("products.id", ondelete="CASCADE"), primary_key=True
    )
    locale: Mapped[Locale] = mapped_column(LocaleType, primary_key=True)
    meta_title: Mapped[str] = mapped_column(String(255), nullable=False)
    meta_description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    keywords: Mapped[list[str] | None] = mapped_column(ARRAY(String), nullable=True)
    canonical: Mapped[str | None] = mapped_column(String(500), nullable=True)
    og_image: Mapped[str | None] = mapped_column(String(500), nullable=True)

    product: Mapped[Product] = relationship(back_populates="seo")


class ProductVariant(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """
    Одна точка сетки размер×цвет. Без soft-delete: скрытие варианта без удаления
    уже покрыто полем `is_active` (явное решение, зафиксированное на фронте).
    """

    __tablename__ = "product_variants"

    product_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("products.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    size: Mapped[str] = mapped_column(String(50), nullable=False)
    color_name: Mapped[str] = mapped_column(String(100), nullable=False)
    color_hex: Mapped[str] = mapped_column(String(7), nullable=False)
    sku: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    price: Mapped[int] = mapped_column(Integer, nullable=False)
    compare_at_price: Mapped[int | None] = mapped_column(Integer, nullable=True)
    stock: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    availability: Mapped[VariantAvailability] = mapped_column(
        VariantAvailabilityType, nullable=False, default=VariantAvailability.OUT_OF_STOCK
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    product: Mapped[Product] = relationship(back_populates="variants")
    images: Mapped[list[ProductImage]] = relationship(
        back_populates="variant",
        cascade="all, delete-orphan",
        lazy="selectin",
        foreign_keys="ProductImage.variant_id",
    )


class ProductImage(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """variant_id is None → общее фото товара; иначе — фото конкретного варианта."""

    __tablename__ = "product_images"

    product_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("products.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    variant_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("product_variants.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    url: Mapped[str] = mapped_column(String(1000), nullable=False)
    # Волна 3, п.C.3 техаудита от 2026-07-06: несколько размеров (JPEG+WebP)
    # для <img srcset> — список объектов `{width, url, urlWebp}`, генерируется
    # `ImageUploadService.upload()`. JSONB здесь — НЕ то же решение, от
    # которого модуль отказался для переводов (см. докстринг файла): это не
    # переводимый текстовый контент со своими запросами по полям, а плоский,
    # однородный по структуре список метаданных одного изображения,
    # запрашивается и читается только целиком вместе с самим изображением.
    srcset: Mapped[list[dict[str, str | int]] | None] = mapped_column(JSONB, nullable=True)
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_primary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    product: Mapped[Product] = relationship(back_populates="images", foreign_keys=[product_id])
    variant: Mapped[ProductVariant | None] = relationship(
        back_populates="images", foreign_keys=[variant_id]
    )
    alt_translations: Mapped[list[ProductImageAltTranslation]] = relationship(
        back_populates="image", cascade="all, delete-orphan", lazy="selectin"
    )


class ProductImageAltTranslation(Base):
    """Аналог `Translation<ImageAltFields>` — перевод alt-текста изображения."""

    __tablename__ = "product_image_alt_translations"
    __table_args__ = (UniqueConstraint("image_id", "locale", name="uq_product_image_alt"),)

    image_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("product_images.id", ondelete="CASCADE"), primary_key=True
    )
    locale: Mapped[Locale] = mapped_column(LocaleType, primary_key=True)
    alt: Mapped[str] = mapped_column(String(500), nullable=False, default="")

    image: Mapped[ProductImage] = relationship(back_populates="alt_translations")
