"""
Чистые вспомогательные функции — порт одноимённых функций из
`LocalProductRepository.ts`. Вынесены отдельно от самого репозитория, чтобы
их можно было покрыть unit-тестами (Фаза H) без поднятия БД.
"""

import re
import uuid

from app.domain.enums import SUPPORTED_LOCALES, Locale, VariantAvailability

_SLUG_DISALLOWED = re.compile(r"[^a-z0-9а-яёўқғҳ\s-]", re.IGNORECASE)
_SLUG_WHITESPACE = re.compile(r"\s+")
_SLUG_DASHES = re.compile(r"-+")

_LOW_STOCK_THRESHOLD = 3


def slugify(value: str) -> str:
    """1:1 порт `slugify()` из LocalProductRepository.ts."""
    value = value.lower()
    value = _SLUG_DISALLOWED.sub("", value)
    value = value.strip()
    value = _SLUG_WHITESPACE.sub("-", value)
    value = _SLUG_DASHES.sub("-", value)
    return value


def generate_sku(brand: str, size: str, color_name: str, index: int) -> str:
    """
    1:1 порт `generateSku()` из LocalProductRepository.ts.

    ВНИМАНИЕ: сам по себе этот формат (`{BRAND}-{SIZE}-{COLOR}-{INDEX}`) НЕ
    гарантирует глобальную уникальность — два РАЗНЫХ товара одного бренда
    с совпадающим размером/цветом/индексом варианта дадут одинаковый SKU.
    На localStorage это было безобидно (уникальность SKU нигде не
    проверялась), но `product_variants.sku` в БД — реальный UNIQUE constraint
    (требования 5 и 10). Вызывающий код (`_build_variant_rows` в
    `product_repository.py`) добавляет короткий случайный суффикс поверх
    этой базы, чтобы коллизия была структурно невозможна — сам формат
    оставлен как есть для читаемости SKU (бренд/размер/цвет узнаваемы).
    """
    brand_code = re.sub(r"\s+", "", brand)[:4].upper()
    color_code = re.sub(r"\s+", "", color_name)[:2].upper()
    return f"{brand_code}-{size}-{color_code}-{index}"


def with_uniqueness_suffix(sku: str) -> str:
    """
    Добавляет короткий случайный суффикс к SKU для гарантии уникальности
    между разными товарами (см. докстринг `generate_sku`). Использует
    `uuid4().hex[:6]` — 6 hex-символов дают 16^6 ≈ 16.7 млн комбинаций,
    достаточно для практической коллизионной безопасности на масштабе
    каталога одного магазина; сама БД дополнительно подстрахует constraint'ом.
    """
    return f"{sku}-{uuid.uuid4().hex[:6].upper()}"


def compute_availability(stock: int) -> VariantAvailability:
    """1:1 порт тернарника: stock===0→out_of_stock, <=3→low_stock, иначе→in_stock."""
    if stock <= 0:
        return VariantAvailability.OUT_OF_STOCK
    if stock <= _LOW_STOCK_THRESHOLD:
        return VariantAvailability.LOW_STOCK
    return VariantAvailability.IN_STOCK


_LETTER_SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "4XL", "5XL"]


def sort_facet_sizes(sizes: list[str]) -> list[str]:
    """
    НЕ порт из LocalProductRepository.ts (там такой логики не было) —
    новое для `get_catalog_facets()` (2026-07, фаза 1 п.5 бэклога).

    Просто `ORDER BY size` в SQL даёт алфавитную сортировку строк, что
    для размеров бессмысленно ('L' < 'M' < 'S' < 'XL' < 'XS' < 'XXL', а
    числовые размеры вообще перемешиваются с буквенными как строки).
    Здесь: буквенные размеры одежды — в естественном порядке (по каталогу
    выше), числовые (размеры обуви и т.п.) — по возрастанию после них,
    всё остальное — в конце как есть.
    """

    def sort_key(size: str) -> tuple[int, int, str]:
        upper = size.upper()
        if upper in _LETTER_SIZE_ORDER:
            return (0, _LETTER_SIZE_ORDER.index(upper), size)
        if size.isdigit():
            return (1, int(size), size)
        return (2, 0, size)

    return sorted(sizes, key=sort_key)


def build_alt_translations(raw_alt: str, product_names: dict[Locale, str]) -> dict[Locale, str]:
    """
    1:1 порт `buildAltTranslations()`: на каждую поддерживаемую локаль — либо
    название товара на этой локали (лучше для SEO), либо введённый alt как есть.
    """
    return {locale: product_names.get(locale) or raw_alt for locale in SUPPORTED_LOCALES}
