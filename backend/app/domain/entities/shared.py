"""
Зеркало `shared/primitives.ts`.

Чистый Python: никаких зависимостей от SQLAlchemy/Pydantic/FastAPI.
Это намеренное архитектурное решение (см. отчёт Фазы B) — domain-сущности
не должны знать, как они хранятся или как отдаются по HTTP.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Generic, TypeVar

from app.domain.enums import Locale

TFields = TypeVar("TFields")


@dataclass(kw_only=True)
class BaseEntity:
    """Аналог `BaseEntity` — id/created_at/updated_at есть у каждой persisted-сущности."""

    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


@dataclass(kw_only=True)
class Translation(Generic[TFields]):
    """Аналог `Translation<TFields>` — перевод сущности на конкретный язык."""

    locale: Locale
    fields: TFields


@dataclass(kw_only=True)
class ProductTranslationFields:
    name: str
    description: str
    # 2026-07, фаза 1 п.6 бэклога: раньше состав ткани и уход были одним
    # захардкоженным текстом на ВСЕ товары на фронте (ProductPageClient.tsx) —
    # неправда для конкретного товара. По умолчанию "" — тем же паттерном,
    # что и у description выше: ни одно из ~10 000 существующих полей не
    # заполнено, это заполняется владельцем постепенно через админку, а не
    # ломает существующие товары необходимостью заполнить всё сразу.
    composition: str = ""
    care_instructions: str = ""


@dataclass(kw_only=True)
class CategoryTranslationFields:
    name: str
    description: str | None = None


@dataclass(kw_only=True)
class SeoMetaFields:
    meta_title: str
    meta_description: str
    keywords: list[str] | None = None
    canonical: str | None = None
    og_image: str | None = None


def resolve_translation(
    translations: list[Translation[TFields]],
    locale: Locale,
    fallback: Locale,
) -> TFields | None:
    """
    Аналог `resolveProductTranslation`/`resolveCategoryTranslation` —
    общая логика разрешения перевода с фолбэком на DEFAULT_LOCALE,
    вынесенная в одно место (на фронте она была продублирована по сущностям).
    """
    for t in translations:
        if t.locale == locale:
            return t.fields
    for t in translations:
        if t.locale == fallback:
            return t.fields
    return None


# Money определён в primitives.ts, но сознательно не используется (зафиксированный
# технический долг #1 фронтенда) — денежные суммы везде остаются `int` (UZS, целые).
