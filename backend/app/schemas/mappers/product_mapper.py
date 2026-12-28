"""Зеркало `productMapper.ts`. Чистые функции: domain-сущности -> DTO."""

from app.domain.entities.category import Category, resolve_category_translation
from app.domain.entities.product import (
    Product,
    ProductImage,
    ProductVariant,
    get_available_colors,
    get_available_sizes,
    get_total_stock,
    resolve_image_alt,
    resolve_product_translation,
)
from app.domain.enums import DEFAULT_LOCALE, Locale
from app.schemas.image import ImageSrcsetEntry
from app.schemas.product import (
    ColorSwatch,
    ImageAltTranslationOutput,
    ProductDTO,
    ProductFullDTO,
    ProductImageDTO,
    ProductImageFullDTO,
    ProductSummaryDTO,
    ProductVariantDTO,
    ProductVariantFullDTO,
)
from app.schemas.translations import (
    ProductTranslationFieldsInput,
    ProductTranslationInput,
    SeoMetaFieldsInput,
    SeoTranslationInput,
)


def _discount_percent(price: int, compare_at_price: int | None) -> int | None:
    if not compare_at_price:
        return None
    return round((1 - price / compare_at_price) * 100)


def _map_image_full(image: ProductImage) -> ProductImageFullDTO:
    return ProductImageFullDTO(
        id=image.id,
        url=image.url,
        order=image.order,
        is_primary=image.is_primary,
        srcset=[
            ImageSrcsetEntry(width=e.width, url=e.url, url_webp=e.url_webp) for e in image.srcset
        ],
        alt_translations=[
            ImageAltTranslationOutput(locale=t.locale, alt=t.fields.alt)
            for t in image.alt_translations
        ],
        created_at=image.created_at,
        updated_at=image.updated_at,
    )


def _map_variant_full(variant: ProductVariant) -> ProductVariantFullDTO:
    return ProductVariantFullDTO(
        id=variant.id,
        size=variant.size,
        color_name=variant.color_name,
        color_hex=variant.color_hex,
        sku=variant.sku,
        price=variant.price,
        compare_at_price=variant.compare_at_price,
        stock=variant.stock,
        availability=variant.availability,
        is_active=variant.is_active,
        images=[_map_image_full(i) for i in variant.images],
        created_at=variant.created_at,
        updated_at=variant.updated_at,
    )


def to_product_full_dto(product: Product) -> ProductFullDTO:
    """
    Интеграция frontend+backend (2026-07): мультиязычная форма
    редактирования товара нуждается во ВСЕХ локалях сразу — в отличие от
    `to_product_dto`/`to_product_summary_dto` (locale-resolved, для витрины).
    """
    return ProductFullDTO(
        id=product.id,
        slug=product.slug,
        category_id=product.category_id,
        brand=product.brand,
        base_price=product.base_price,
        status=product.status,
        is_new=product.is_new,
        is_trending=product.is_trending,
        is_featured=product.is_featured,
        season=product.season,
        translations=[
            ProductTranslationInput(
                locale=t.locale,
                fields=ProductTranslationFieldsInput(
                    name=t.fields.name,
                    description=t.fields.description,
                    composition=t.fields.composition,
                    care_instructions=t.fields.care_instructions,
                ),
            )
            for t in product.translations
        ],
        seo=[
            SeoTranslationInput(
                locale=s.locale,
                fields=SeoMetaFieldsInput(
                    meta_title=s.fields.meta_title,
                    meta_description=s.fields.meta_description,
                    keywords=s.fields.keywords,
                    canonical=s.fields.canonical,
                    og_image=s.fields.og_image,
                ),
            )
            for s in product.seo
        ],
        images=[_map_image_full(i) for i in product.images],
        variants=[_map_variant_full(v) for v in product.variants],
        tags=product.tags,
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


def _map_image(image: ProductImage, locale: Locale) -> ProductImageDTO:
    return ProductImageDTO(
        id=image.id,
        url=image.url,
        alt=resolve_image_alt(image, locale),
        order=image.order,
        is_primary=image.is_primary,
        srcset=[
            ImageSrcsetEntry(width=e.width, url=e.url, url_webp=e.url_webp) for e in image.srcset
        ],
    )


def _map_variant(variant: ProductVariant, locale: Locale) -> ProductVariantDTO:
    return ProductVariantDTO(
        id=variant.id,
        size=variant.size,
        color_name=variant.color_name,
        color_hex=variant.color_hex,
        sku=variant.sku,
        price=variant.price,
        compare_at_price=variant.compare_at_price,
        discount_percent=_discount_percent(variant.price, variant.compare_at_price),
        stock=variant.stock,
        availability=variant.availability,
        images=[_map_image(img, locale) for img in variant.images],
        is_active=variant.is_active,
    )


def to_product_dto(product: Product, category: Category, locale: Locale) -> ProductDTO:
    translation = resolve_product_translation(product, locale, DEFAULT_LOCALE)
    category_translation = resolve_category_translation(category, locale, DEFAULT_LOCALE)

    active_variants = [v for v in product.variants if v.is_active]
    prices = [v.price for v in active_variants]
    compare_at_prices = [v.compare_at_price for v in active_variants if v.compare_at_price]
    discount_percents = [
        p
        for p in (_discount_percent(v.price, v.compare_at_price) for v in active_variants)
        if p is not None
    ]

    return ProductDTO(
        id=product.id,
        slug=product.slug,
        name=translation.name,
        description=translation.description,
        composition=translation.composition,
        care_instructions=translation.care_instructions,
        brand=product.brand,
        category_id=product.category_id,
        category_name=category_translation.name,
        category_slug=category.slug,
        base_price=product.base_price,
        status=product.status,
        is_new=product.is_new,
        is_trending=product.is_trending,
        is_featured=product.is_featured,
        season=product.season,
        images=[_map_image(img, locale) for img in product.images],
        variants=[_map_variant(v, locale) for v in product.variants],
        total_stock=get_total_stock(product),
        available_sizes=get_available_sizes(product),
        available_colors=[ColorSwatch(**c) for c in get_available_colors(product)],
        min_price=min(prices) if prices else product.base_price,
        max_compare_at_price=max(compare_at_prices) if compare_at_prices else None,
        max_discount_percent=max(discount_percents) if discount_percents else None,
        created_at=product.created_at,
        locale=locale,
    )


def to_product_summary_dto(product: Product, locale: Locale) -> ProductSummaryDTO:
    translation = resolve_product_translation(product, locale, DEFAULT_LOCALE)
    active_variants = [v for v in product.variants if v.is_active]
    prices = [v.price for v in active_variants]
    compare_at_prices = [v.compare_at_price for v in active_variants if v.compare_at_price]
    discount_percents = [
        p
        for p in (_discount_percent(v.price, v.compare_at_price) for v in active_variants)
        if p is not None
    ]

    all_images = product.images or [img for v in active_variants for img in v.images]
    sorted_images = sorted(all_images, key=lambda img: img.order)

    # Set в JS сохраняет порядок появления — здесь дублей убираем тем же способом.
    seen_hex: list[str] = []
    for v in active_variants:
        if v.color_hex not in seen_hex:
            seen_hex.append(v.color_hex)

    return ProductSummaryDTO(
        id=product.id,
        slug=product.slug,
        name=translation.name,
        brand=product.brand,
        primary_image_url=sorted_images[0].url if sorted_images else "",
        secondary_image_url=sorted_images[1].url if len(sorted_images) > 1 else None,
        min_price=min(prices) if prices else product.base_price,
        max_compare_at_price=max(compare_at_prices) if compare_at_prices else None,
        max_discount_percent=max(discount_percents) if discount_percents else None,
        is_new=product.is_new,
        is_trending=product.is_trending,
        color_swatches=seen_hex[:5],
    )
