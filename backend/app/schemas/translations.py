"""
Pydantic-зеркало `Translation<TFields>` для входящих данных (создание/обновление
товара, категории, магазина). В отличие от domain-слоя (Фаза B, generic
`Translation[TFields]`), здесь — конкретные классы на каждую форму полей:
Pydantic-generics усложнили бы имена схем в OpenAPI без реальной выгоды на
таком небольшом и фиксированном наборе форм перевода.

`max_length` (волна 2, п.2.6 техаудита от 2026-07-06) синхронизирован с
ограничениями соответствующих колонок БД (`String(N)`, см. `app/db/models/`)
— слишком длинный ввод отклоняется понятным `422` на границе API, а не
падает необработанным исключением на уровне БД. Поля, отражающие `Text`-
колонки без ограничения длины в БД (`description`, `meta_description`),
намеренно НЕ получают `max_length` здесь — синхронизировать нечего.
"""

from pydantic import Field

from app.domain.enums import Locale
from app.schemas.base import CamelModel


class ProductTranslationFieldsInput(CamelModel):
    # 2026-08-28, раздел 12 ТЗ: было без min_length — пустое название
    # товара технически проходило как валидное значение.
    name: str = Field(min_length=1, max_length=500)  # products.name: String(500)
    description: str
    # 2026-07, фаза 1 п.6 бэклога — необязательные, как и description
    # (Text-колонка без ограничения длины в БД, max_length синхронизировать нечего).
    composition: str = ""
    care_instructions: str = ""


class CategoryTranslationFieldsInput(CamelModel):
    name: str = Field(min_length=1, max_length=255)  # categories.name: String(255)
    description: str | None = None


class StoreTranslationFieldsInput(CamelModel):
    name: str = Field(min_length=1, max_length=255)  # stores.name: String(255)
    address: str = Field(min_length=1, max_length=500)  # stores.address: String(500)
    city: str = Field(min_length=1, max_length=255)  # stores.city: String(255)
    hours: str = Field(min_length=1, max_length=255)  # stores.hours: String(255)


class SeoMetaFieldsInput(CamelModel):
    meta_title: str = Field(
        min_length=1, max_length=255
    )  # *_seo_translations.meta_title: String(255)
    meta_description: str
    keywords: list[str] | None = None
    canonical: str | None = Field(default=None, max_length=500)
    og_image: str | None = Field(default=None, max_length=500)


class ProductTranslationInput(CamelModel):
    locale: Locale
    fields: ProductTranslationFieldsInput


class CategoryTranslationInput(CamelModel):
    locale: Locale
    fields: CategoryTranslationFieldsInput


class StoreTranslationInput(CamelModel):
    locale: Locale
    fields: StoreTranslationFieldsInput


class SeoTranslationInput(CamelModel):
    locale: Locale
    fields: SeoMetaFieldsInput
