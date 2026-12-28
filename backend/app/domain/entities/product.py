"""Зеркало `Product.ts`."""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field

from app.domain.entities.shared import (
    BaseEntity,
    ProductTranslationFields,
    SeoMetaFields,
    Translation,
    resolve_translation,
)
from app.domain.enums import DEFAULT_LOCALE, Locale, ProductStatus, Season, VariantAvailability


@dataclass(kw_only=True)
class ImageAltFields:
    alt: str


@dataclass(frozen=True, kw_only=True)
class ImageSrcsetEntry:
    """
    Один размер адаптивного изображения (волна 3, п.C.3 техаудита от
    2026-07-06) — `<img srcset>` собирается фронтендом из списка таких
    записей, JPEG (`url`) и WebP (`url_webp`) на каждую ширину.
    """

    width: int
    url: str
    url_webp: str


@dataclass(kw_only=True)
class ProductImage(BaseEntity):
    """
    variant_id is None  → общее фото товара (показывается, если у варианта своих фото нет)
    variant_id not None → фото привязано к конкретному варианту (цвет/размер)
    """

    product_id: uuid.UUID
    variant_id: uuid.UUID | None
    url: str
    srcset: list[ImageSrcsetEntry] = field(default_factory=list)
    alt_translations: list[Translation[ImageAltFields]] = field(default_factory=list)
    order: int
    is_primary: bool


@dataclass(kw_only=True)
class ProductVariant(BaseEntity):
    """Одна точка сетки размер×цвет — со своей ценой/остатком/SKU/фото/статусом."""

    product_id: uuid.UUID
    size: str
    color_name: str
    color_hex: str
    sku: str
    price: int
    compare_at_price: int | None = None
    stock: int
    availability: VariantAvailability
    images: list[ProductImage] = field(default_factory=list)
    is_active: bool = True


@dataclass(kw_only=True)
class Product(BaseEntity):
    slug: str
    category_id: uuid.UUID
    brand: str
    base_price: int
    status: ProductStatus
    is_new: bool = False
    is_trending: bool = False
    is_featured: bool = False
    season: Season
    translations: list[Translation[ProductTranslationFields]] = field(default_factory=list)
    seo: list[Translation[SeoMetaFields]] = field(default_factory=list)
    variants: list[ProductVariant] = field(default_factory=list)
    images: list[ProductImage] = field(default_factory=list)
    tags: list[str] = field(default_factory=list)


def resolve_product_translation(
    product: Product, locale: Locale, fallback: Locale = DEFAULT_LOCALE
) -> ProductTranslationFields:
    return resolve_translation(product.translations, locale, fallback) or ProductTranslationFields(
        name="", description=""
    )


def resolve_image_alt(
    image: ProductImage, locale: Locale, fallback: Locale = DEFAULT_LOCALE
) -> str:
    fields = resolve_translation(image.alt_translations, locale, fallback)
    return fields.alt if fields else ""


def get_total_stock(product: Product) -> int:
    """Аналог `getTotalStock` — агрегирует остаток по всем активным вариантам."""
    return sum(v.stock for v in product.variants if v.is_active)


def get_available_sizes(product: Product) -> list[str]:
    """Аналог `getAvailableSizes`, порядок появления сохраняется (как Set в JS)."""
    seen: list[str] = []
    for v in product.variants:
        if v.is_active and v.size not in seen:
            seen.append(v.size)
    return seen


def get_available_colors(product: Product) -> list[dict[str, str]]:
    """Аналог `getAvailableColors`."""
    seen: dict[str, str] = {}
    for v in product.variants:
        if v.is_active and v.color_name not in seen:
            seen[v.color_name] = v.color_hex
    return [{"name": name, "hex": hex_value} for name, hex_value in seen.items()]


def find_variant(product: Product, size: str, color_name: str) -> ProductVariant | None:
    """Аналог `findVariant` — поиск конкретной точки сетки размер×цвет."""
    for v in product.variants:
        if v.is_active and v.size == size and v.color_name == color_name:
            return v
    return None
