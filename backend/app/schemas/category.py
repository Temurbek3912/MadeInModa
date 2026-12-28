"""Зеркало `CategoryDTO` (из OrderDTO.ts) + `ICategoryRepository.ts`."""

import uuid
from datetime import datetime

from pydantic import Field, field_validator

from app.domain.enums import Locale
from app.schemas.base import CamelModel
from app.schemas.translations import CategoryTranslationInput, SeoTranslationInput


def _check_category_image_url(value: str | None) -> str | None:
    """
    Фото категории — только то, что отдаёт наш `/images/upload` (относительный `/media/…`)
    либо обычный http(s)-URL. Пустая строка = «нет фото». Всё остальное (`javascript:`,
    `data:` и т.п.) отклоняется: значение попадает в `src` картинки на витрине.
    """
    if value is None:
        return None
    value = value.strip()
    if not value:
        return None
    if value.startswith("/media/") or value.startswith(("https://", "http://")):
        return value
    raise ValueError("Фото категории: ожидается путь /media/… или ссылка http(s)")


class CategoryDTO(CamelModel):
    id: uuid.UUID
    slug: str
    name: str
    description: str | None = None
    emoji: str
    color_from: str
    color_to: str
    image_url: str | None = None
    product_count: int
    order: int
    locale: Locale


class CategoryCreateInput(CamelModel):
    translations: list[CategoryTranslationInput]
    seo: list[SeoTranslationInput]
    emoji: str = Field(max_length=16)  # categories.emoji: String(16)
    color_from: str = Field(max_length=7)  # categories.color_from: String(7)
    color_to: str = Field(max_length=7)  # categories.color_to: String(7)
    image_url: str | None = Field(default=None, max_length=500)  # categories.image_url: String(500)
    parent_id: uuid.UUID | None = None
    slug: str | None = Field(default=None, max_length=255)  # categories.slug: String(255)

    _check_image_url = field_validator("image_url")(_check_category_image_url)


class CategoryUpdateInput(CamelModel):
    """Partial<CategoryCreateInput>."""

    translations: list[CategoryTranslationInput] | None = None
    seo: list[SeoTranslationInput] | None = None
    emoji: str | None = Field(default=None, max_length=16)
    color_from: str | None = Field(default=None, max_length=7)
    color_to: str | None = Field(default=None, max_length=7)
    # Явный `null` = убрать фото; поле не передано = не менять
    # (репозиторий смотрит model_fields_set).
    image_url: str | None = Field(default=None, max_length=500)
    parent_id: uuid.UUID | None = None
    slug: str | None = Field(default=None, max_length=255)

    _check_image_url = field_validator("image_url")(_check_category_image_url)


class CategoryFullDTO(CamelModel):
    """
    Мультиязычная форма (интеграция frontend+backend, 2026-07) — все
    переводы сразу, для формы редактирования категории (в отличие от
    `CategoryDTO`, resolved на одну локаль, для витрины).
    """

    id: uuid.UUID
    slug: str
    parent_id: uuid.UUID | None
    emoji: str
    color_from: str
    color_to: str
    image_url: str | None = None
    order: int
    translations: list[CategoryTranslationInput]
    seo: list[SeoTranslationInput]
    created_at: datetime
    updated_at: datetime
