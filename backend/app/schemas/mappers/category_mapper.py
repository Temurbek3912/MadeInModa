"""Зеркало `categoryMapper.ts`."""

from app.domain.entities.category import Category, resolve_category_translation
from app.domain.enums import DEFAULT_LOCALE, Locale
from app.schemas.category import CategoryDTO, CategoryFullDTO
from app.schemas.translations import (
    CategoryTranslationFieldsInput,
    CategoryTranslationInput,
    SeoMetaFieldsInput,
    SeoTranslationInput,
)


def to_category_dto(category: Category, locale: Locale, product_count: int) -> CategoryDTO:
    translation = resolve_category_translation(category, locale, DEFAULT_LOCALE)

    return CategoryDTO(
        id=category.id,
        slug=category.slug,
        name=translation.name,
        description=translation.description,
        emoji=category.emoji,
        color_from=category.color_from,
        color_to=category.color_to,
        image_url=category.image_url,
        product_count=product_count,
        order=category.order,
        locale=locale,
    )


def to_category_full_dto(category: Category) -> CategoryFullDTO:
    """Интеграция frontend+backend (2026-07): все переводы сразу — для формы редактирования."""
    return CategoryFullDTO(
        id=category.id,
        slug=category.slug,
        parent_id=category.parent_id,
        emoji=category.emoji,
        color_from=category.color_from,
        color_to=category.color_to,
        image_url=category.image_url,
        order=category.order,
        translations=[
            CategoryTranslationInput(
                locale=t.locale,
                fields=CategoryTranslationFieldsInput(
                    name=t.fields.name, description=t.fields.description
                ),
            )
            for t in category.translations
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
            for s in category.seo
        ],
        created_at=category.created_at,
        updated_at=category.updated_at,
    )
