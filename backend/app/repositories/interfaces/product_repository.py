"""
Зеркало `IProductRepository.ts` + серверная пагинация/фильтрация
(волна 1 техаудита от 2026-07-06, п.1.1).

БЫЛО: `find_all()` без параметров грузил ВСЮ таблицу товаров целиком, а
фильтрация (бренд/размер/цвет/наличие/акция/категория) и сортировка
выполнялись Python-циклами в сервисе уже после полной загрузки — при
большом каталоге это не «медленно», а нерабочее состояние (не участвуют
индексы БД, весь объём данных гоняется по сети на каждый заход на сайт).

СТАЛО: `find_page()` принимает структурированный `ProductQuery` и
транслирует все фильтры в SQL `WHERE` (в т.ч. `EXISTS`-подзапросы к
вариантам для size/color/in_stock/is_sale), сортировку — в `ORDER BY`
(включая сортировку по цене через коррелированный подзапрос MIN(price)),
а `limit`/`offset` — в `LIMIT`/`OFFSET`. Общее количество (без учёта
лимита) возвращается отдельно для метаданных пагинации.

`Protocol` (а не ABC): контракт хранилища товаров проверяется структурно
(mypy), без необходимости конкретной реализации явно наследоваться от
базового класса — то же самое отношение "интерфейс — деталь реализации не
важна", что и у TS `interface`. Не знает, ГДЕ хранятся данные — SQLAlchemy
сейчас (Фаза E), что угодно другое потом. Сервисы зависят только от этого
протокола (инверсия зависимостей), конкретная реализация подключается через
FastAPI `Depends()` (Фаза E/F).
"""

import uuid
from dataclasses import dataclass
from typing import Protocol

from app.domain.entities.product import Product
from app.domain.enums import DiscountType, Locale, ProductStatus, Season
from app.schemas.product import ProductCreateInput, ProductUpdateInput


@dataclass(kw_only=True)
class ProductQuery:
    """
    SQL-уровня контракт фильтрации/пагинации каталога.

    Категория здесь уже разрешена в `category_id` — резолвинг slug -> id
    остаётся на сервисе (через `ICategoryRepository.find_by_slug`), сюда
    попадают только параметры, транслируемые репозиторием прямо в
    `WHERE`/`ORDER BY`/`LIMIT`.
    """

    status: ProductStatus | None = None
    category_id: uuid.UUID | None = None
    brands: list[str] | None = None
    sizes: list[str] | None = None
    colors: list[str] | None = None
    in_stock_only: bool = False
    is_new: bool = False
    is_sale: bool = False
    # 2026-08-11: фильтр по сезону — Season.ALL считается совместимым с
    # ЛЮБЫМ конкретным сезоном (аксессуар/базовая вещь, актуальная круглый
    # год, не должна пропадать из фильтра "Зима"), см. докстринг у
    # `or_(...)` в `_apply_filters`. Сам `Season.ALL` как значение фильтра
    # не передаётся — "все сезоны" на фронте означает "фильтр не применён"
    # (season=None), а не отдельный вариант выбора.
    season: Season | None = None
    # 2026-07, фаза 3 бэклога, п.10: диапазон цены — "ЕСТЬ хотя бы один
    # активный вариант в диапазоне" (тот же принцип exists()-подзапроса,
    # что и у in_stock_only/is_sale ниже), а не "минимальная цена товара
    # попадает в диапазон" — так товар с вариантами 100k-500k не
    # выпадает из фильтра "до 150k", если хотя бы один вариант укладывается.
    min_price: int | None = None
    max_price: int | None = None
    ids: list[uuid.UUID] | None = None
    exclude_id: uuid.UUID | None = None
    sort: str | None = None  # 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'relevance'
    limit: int | None = None
    offset: int = 0
    # Волна 3, п.D.1 техаудита от 2026-07-06: полнотекстовый поиск по
    # названию/описанию ТЕКУЩЕЙ локали (+ бренд, простое совпадение
    # подстроки — короткие точные строки, ILIKE тут уместнее tsvector).
    # `search_locale` — которую локаль искать (переводы у товара разные на
    # каждый язык); по умолчанию DEFAULT_LOCALE, если сервис не передал явно.
    search: str | None = None
    search_locale: Locale = Locale.RU


@dataclass
class ProductPage:
    """Страница результатов + общее количество без учёта limit/offset (для meta пагинации)."""

    items: list[Product]
    total: int


@dataclass
class ColorFacet:
    name: str
    hex: str


@dataclass
class ProductFacets:
    """
    Различные значения brand/color/size СРЕДИ активных, неудалённых
    товаров (2026-07, фаза 1 п.5 бэклога) — для фильтров каталога и
    бегущей строки брендов на главной странице фронтенда. Раньше это был
    захардкоженный demo-список на фронте (включавший тестовые бренды
    вроде ZARA/H&M — см. `BRANDS`/`COLORS`/`SIZES` в `lib/data.ts` и
    `CatalogView.tsx`), не имевший отношения к реальному каталогу.

    Три лёгких `SELECT DISTINCT` вместо чтения товаров целиком — не
    конфликтует с find_page()/пагинацией (волна 1), это отдельный,
    гораздо более дешёвый запрос.
    """

    brands: list[str]
    colors: list[ColorFacet]
    sizes: list[str]


class IProductRepository(Protocol):
    async def find_page(self, query: ProductQuery) -> ProductPage: ...

    async def get_catalog_facets(self) -> ProductFacets:
        """Distinct бренды/цвета/размеры среди активных товаров — см. докстринг ProductFacets."""
        ...

    async def count_by_category(self, status: ProductStatus | None = None) -> dict[uuid.UUID, int]:
        """
        Кол-во товаров на категорию (опционально — только со статусом
        `status`) без загрузки самих товаров. Замена Python-циклу вида
        `for p in await find_all(): count if p.category_id == c.id`.
        """
        ...

    async def find_by_id(self, id: uuid.UUID) -> Product | None: ...

    async def find_by_slug(self, slug: str) -> Product | None: ...

    async def create(self, input: ProductCreateInput) -> Product: ...

    async def update(self, id: uuid.UUID, input: ProductUpdateInput) -> Product: ...

    async def delete(self, id: uuid.UUID) -> None: ...

    async def duplicate(self, id: uuid.UUID) -> Product: ...

    async def adjust_variant_stock(
        self, product_id: uuid.UUID, variant_id: uuid.UUID, new_stock: int
    ) -> Product:
        """Точечно меняет остаток ОДНОГО варианта, не трогая SKU/фото остальных."""
        ...

    async def apply_discount_to_product(
        self, product_id: uuid.UUID, discount_type: DiscountType, value: int
    ) -> None:
        """
        2026-08-11, скидки на срок: у КАЖДОГО активного варианта товара
        `compare_at_price` становится текущей `price` (снимок "было"),
        `price` — эта же цена минус посчитанная скидка (см.
        `calculate_discount_amount` в domain/entities/discount.py). Разные
        варианты (размер/цвет) могут стоить по-разному — процент/фикс.
        сумма применяется к цене КАЖДОГО варианта отдельно, не к единой
        "цене товара". Не поднимает исключение, если товар не найден —
        вызывается из фоновой сверки (DiscountService.reconcile_due_discounts),
        где к этому моменту товар уже мог быть удалён; сама скидка в этом
        случае просто помечается применённой без видимого эффекта.
        """
        ...

    async def revert_discount_for_product(self, product_id: uuid.UUID) -> None:
        """Обратное действие: `price` = текущий `compare_at_price`, `compare_at_price` очищается."""
        ...
