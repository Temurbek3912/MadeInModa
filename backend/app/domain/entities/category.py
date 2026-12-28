"""Зеркало `Category.ts`."""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field

from app.domain.entities.shared import (
    BaseEntity,
    CategoryTranslationFields,
    SeoMetaFields,
    Translation,
    resolve_translation,
)
from app.domain.enums import DEFAULT_LOCALE, Locale


@dataclass(kw_only=True)
class Category(BaseEntity):
    slug: str
    parent_id: uuid.UUID | None
    emoji: str
    color_from: str
    color_to: str
    order: int
    image_url: str | None = None
    translations: list[Translation[CategoryTranslationFields]] = field(default_factory=list)
    seo: list[Translation[SeoMetaFields]] = field(default_factory=list)


def resolve_category_translation(
    category: Category, locale: Locale, fallback: Locale = DEFAULT_LOCALE
) -> CategoryTranslationFields:
    return resolve_translation(
        category.translations, locale, fallback
    ) or CategoryTranslationFields(name="")
