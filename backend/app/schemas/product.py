"""
Зеркало `ProductDTO.ts` (вывод) + `ProductCreateInput`/`ProductUpdateInput`
из `IProductRepository.ts` (ввод).

ProductDTO — то, что видит UI: перевод уже разрешён на конкретную локаль
(готовая строка `name`, а не массив `Translation<T>`), плюс посчитанные
агрегаты (totalStock, minPrice, ...). Это НЕ ORM-модель и не domain-сущность —
маппинг Product (domain) → ProductDTO делает `app/schemas/mappers/product_mapper.py`.
"""

import uuid
from datetime import datetime

from pydantic import Field

from app.domain.enums import Locale, ProductStatus, Season, VariantAvailability
from app.schemas.base import CamelModel
from app.schemas.image import ImageSrcsetEntry
from app.schemas.translations import ProductTranslationInput, SeoTranslationInput

# ---------------------------------------------------------------------------
# Output (= ProductDTO.ts)
# ---------------------------------------------------------------------------


class ProductImageDTO(CamelModel):
    id: uuid.UUID
    url: str
    alt: str
    order: int
    is_primary: bool
    srcset: list[ImageSrcsetEntry] = []


class ColorSwatch(CamelModel):
    name: str
    hex: str


class ProductVariantDTO(CamelModel):
    id: uuid.UUID
    size: str
    color_name: str
    color_hex: str
    sku: str
    price: int
    compare_at_price: int | None = None
    discount_percent: int | None = None
    stock: int
    availability: VariantAvailability
    images: list[ProductImageDTO]
    is_active: bool


class ProductDTO(CamelModel):
    id: uuid.UUID
    slug: str
    name: str
    description: str
    # 2026-07, фаза 1 п.6 бэклога: раньше это был один захардкоженный текст
    # на фронте для ВСЕХ товаров (см. CHANGELOG-frontend-fixes) — теперь
    # реальные данные конкретного товара. Пустая строка = ещё не заполнено
    # владельцем — фронт должен показать нейтральный fallback, а не пустоту.
    composition: str
    care_instructions: str
    brand: str
    category_id: uuid.UUID
    category_name: str
    category_slug: str
    base_price: int
    status: ProductStatus
    is_new: bool
    is_trending: bool
    is_featured: bool
    season: Season
    images: list[ProductImageDTO]
    variants: list[ProductVariantDTO]
    total_stock: int
    available_sizes: list[str]
    available_colors: list[ColorSwatch]
    min_price: int
    max_compare_at_price: int | None = None
    max_discount_percent: int | None = None
    created_at: datetime
    locale: Locale


class ProductSummaryDTO(CamelModel):
    """Облегчённая версия для списков/каталога — без полного описания и вариантов."""

    id: uuid.UUID
    slug: str
    name: str
    brand: str
    primary_image_url: str
    secondary_image_url: str | None = None
    min_price: int
    max_compare_at_price: int | None = None
    max_discount_percent: int | None = None
    is_new: bool
    is_trending: bool
    color_swatches: list[str]


class ColorFacetDTO(CamelModel):
    name: str
    hex: str


class ProductFacetsDTO(CamelModel):
    """
    Реальные бренды/цвета/размеры каталога (2026-07, фаза 1 п.5 бэклога) —
    для фильтров витрины и бегущей строки брендов на главной. См.
    докстринг `ProductFacets` в `app/repositories/interfaces/product_repository.py`.
    """

    brands: list[str]
    colors: list[ColorFacetDTO]
    sizes: list[str]


# ---------------------------------------------------------------------------
# Full (мультиязычный, для формы редактирования на фронтенде) — интеграция
# frontend+backend, 2026-07. `ProductDTO`/`ProductSummaryDTO` выше — locale-
# resolved, для витрины. Форма редактирования товара на фронте
# (`ProductFormModal`) заполняет поля для ru/uz/en ОДНОВРЕМЕННО — ей нужен
# полный `Product` (все переводы сразу), а не разрешённый на один язык.
# Переиспользует `ProductTranslationInput`/`SeoTranslationInput` — та же
# форма `{locale, fields}`, что и на входе (create/update).
# ---------------------------------------------------------------------------


class ImageAltTranslationOutput(CamelModel):
    locale: Locale
    alt: str


class ProductImageFullDTO(CamelModel):
    id: uuid.UUID
    url: str
    order: int
    is_primary: bool
    srcset: list[ImageSrcsetEntry] = []
    alt_translations: list[ImageAltTranslationOutput]
    created_at: datetime
    updated_at: datetime


class ProductVariantFullDTO(CamelModel):
    id: uuid.UUID
    size: str
    color_name: str
    color_hex: str
    sku: str
    price: int
    compare_at_price: int | None = None
    stock: int
    availability: VariantAvailability
    is_active: bool
    images: list[ProductImageFullDTO]
    created_at: datetime
    updated_at: datetime


class ProductFullDTO(CamelModel):
    id: uuid.UUID
    slug: str
    category_id: uuid.UUID
    brand: str
    base_price: int
    status: ProductStatus
    is_new: bool
    is_trending: bool
    is_featured: bool
    season: Season
    translations: list[ProductTranslationInput]
    seo: list[SeoTranslationInput]
    images: list[ProductImageFullDTO]
    variants: list[ProductVariantFullDTO]
    tags: list[str]
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Input (= IProductRepository.ts: ProductCreateInput / ProductUpdateInput)
# ---------------------------------------------------------------------------


class ProductImageInput(CamelModel):
    """
    `alt` задаётся один раз при загрузке фото. Репозиторий (Фаза E)
    автоматически разворачивает его в alt-переводы на все локали,
    переиспользуя соответствующий перевод названия товара — alt-текст не
    остаётся пустым на узбекском/английском, даже если владелец ввёл
    подпись только на одном языке (поведение 1:1 с `IProductRepository.ts`).

    `srcset` (волна 3, п.C.3 техаудита от 2026-07-06) — необязательное поле:
    фронтенд передаёт сюда ровно то, что вернул `POST /images/upload` в
    `UploadedImageDTO.srcset`, чтобы дополнительные размеры сохранились
    вместе с товаром, а не потерялись после загрузки.
    """

    url: str = Field(max_length=1000)  # product_images.url: String(1000)
    alt: str = Field(max_length=500)  # product_image_alt_translations.alt: String(500)
    srcset: list[ImageSrcsetEntry] = []


class ProductVariantInput(CamelModel):
    size: str = Field(max_length=50)  # product_variants.size: String(50)
    color_name: str = Field(max_length=100)  # product_variants.color_name: String(100)
    color_hex: str = Field(max_length=7)  # product_variants.color_hex: String(7)
    # 2026-07-30: раньше здесь не было вообще никакой проверки — можно было
    # сохранить товар с отрицательной ценой или отрицательным остатком.
    # ge=0 — чисто additive: ничего не меняет для корректных данных.
    price: int | None = Field(default=None, ge=0)
    compare_at_price: int | None = Field(default=None, ge=0)
    stock: int = Field(ge=0)
    images: list[ProductImageInput] | None = None


class ProductCreateInput(CamelModel):
    """
    `is_trending` сюда намеренно не входит (как и в `ProductCreateInput.ts`) —
    это не редактируемый владельцем флаг, а производное значение (выставляется
    отдельным правилом/job'ом на основе продаж — деталь Service-слоя, Фаза E).
    """

    translations: list[ProductTranslationInput]
    seo: list[SeoTranslationInput]
    brand: str = Field(max_length=255)  # products.brand: String(255)
    category_id: uuid.UUID
    base_price: int = Field(ge=0)  # 2026-07-30: не было проверки — см. ProductVariantInput выше
    status: ProductStatus
    is_new: bool
    is_featured: bool
    season: Season
    images: list[ProductImageInput]
    variants: list[ProductVariantInput]
    # Если не задан — сгенерируется из translations[ru].name (Фаза E).
    slug: str | None = Field(default=None, max_length=255)  # products.slug: String(255)


class ProductUpdateInput(CamelModel):
    """Partial<ProductCreateInput> — все поля необязательны."""

    translations: list[ProductTranslationInput] | None = None
    seo: list[SeoTranslationInput] | None = None
    brand: str | None = Field(default=None, max_length=255)
    category_id: uuid.UUID | None = None
    base_price: int | None = Field(default=None, ge=0)
    status: ProductStatus | None = None
    is_new: bool | None = None
    is_featured: bool | None = None
    season: Season | None = None
    images: list[ProductImageInput] | None = None
    variants: list[ProductVariantInput] | None = None
    slug: str | None = Field(default=None, max_length=255)


class StockAdjustmentInput(CamelModel):
    """Зеркало аргумента `newStock` метода `adjustVariantStock` (IProductRepository.ts)."""

    new_stock: int = Field(ge=0)
