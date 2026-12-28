"""
Реализация `IProductRepository` на SQLAlchemy 2.0 (async).

Бизнес-логика create/update/duplicate/adjustVariantStock — прямой порт
`LocalProductRepository.ts` (см. `product_helpers.py` для перенесённых
чистых функций). Два места, где реальная БД требует отступления от
localStorage-поведения, явно задокументированы по месту:
1. `update()` с заменой вариантов может упасть `ConflictError`, если по
   старым вариантам уже есть история заказов/продаж (FK-защита, которой
   физически не могло быть в localStorage).
2. `duplicate()` обязан сгенерировать НОВЫЕ SKU для скопированных
   вариантов — `product_variants.sku` уникален в БД, а localStorage-версия
   копировала SKU как есть (там это было безвредно).
"""

import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import Select, and_, exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.db.models.product import Product as ProductORM
from app.db.models.product import (
    ProductImage,
    ProductImageAltTranslation,
    ProductSeoTranslation,
    ProductTranslation,
    ProductVariant,
)
from app.domain.entities.discount import calculate_discount_amount
from app.domain.entities.product import Product
from app.domain.enums import DiscountType, Locale, ProductStatus, Season
from app.repositories.interfaces.product_repository import (
    ColorFacet,
    ProductFacets,
    ProductPage,
    ProductQuery,
)
from app.repositories.sqlalchemy.mappers import product_orm_to_domain
from app.repositories.sqlalchemy.product_helpers import (
    build_alt_translations,
    compute_availability,
    generate_sku,
    slugify,
    sort_facet_sizes,
    with_uniqueness_suffix,
)
from app.schemas.product import (
    ProductCreateInput,
    ProductImageInput,
    ProductUpdateInput,
    ProductVariantInput,
)
from app.schemas.translations import ProductTranslationInput, SeoTranslationInput


def _build_translation_rows(
    translations: list[ProductTranslationInput],
) -> list[ProductTranslation]:
    return [
        ProductTranslation(
            locale=t.locale,
            name=t.fields.name,
            description=t.fields.description,
            composition=t.fields.composition,
            care_instructions=t.fields.care_instructions,
        )
        for t in translations
    ]


def _build_seo_rows(seo_inputs: list[SeoTranslationInput]) -> list[ProductSeoTranslation]:
    return [
        ProductSeoTranslation(
            locale=s.locale,
            meta_title=s.fields.meta_title,
            meta_description=s.fields.meta_description,
            keywords=s.fields.keywords,
            canonical=s.fields.canonical,
            og_image=s.fields.og_image,
        )
        for s in seo_inputs
    ]


def _srcset_to_json(srcset: Sequence[Any]) -> list[dict[str, str | int]] | None:
    """
    Волна 3, п.C.3 техаудита: Pydantic `ImageSrcsetEntry`/domain
    `ImageSrcsetEntry` -> JSON-совместимый список для колонки `JSONB`.
    `Sequence[Any]`, а не конкретный тип: вызывается и с Pydantic-версией
    (создание/обновление — `ProductImageInput.srcset`), и с
    domain-версией (копирование в `duplicate()`) — это две структурно
    идентичные, но разные по классу сущности (одни и те же поля
    `width`/`url`/`url_webp`), общий protocol заводить ради двух вызовов
    избыточно. Пустой список -> `None` (не храним пустой массив там, где
    смысл — "нет данных").
    """
    if not srcset:
        return None
    return [{"width": e.width, "url": e.url, "urlWebp": e.url_webp} for e in srcset]


def _build_image_rows(
    images: list[ProductImageInput], product_names: dict[Locale, str]
) -> list[ProductImage]:
    rows = []
    for idx, img in enumerate(images):
        alt_by_locale = build_alt_translations(img.alt, product_names)
        rows.append(
            ProductImage(
                url=img.url,
                srcset=_srcset_to_json(img.srcset),
                order=idx,
                is_primary=idx == 0,
                alt_translations=[
                    ProductImageAltTranslation(locale=locale, alt=alt)
                    for locale, alt in alt_by_locale.items()
                ],
            )
        )
    return rows


def _build_variant_rows(
    brand: str,
    variants: list[ProductVariantInput],
    product_names: dict[Locale, str],
    base_price: int,
) -> list[ProductVariant]:
    """
    2026-08-28: было `price=v.price or 0` — при непереданной (`None`) цене
    варианта товар молча сохранялся с ценой 0, хотя докстринг
    `ProductImageInput`/схема `ProductVariantInput.price: int | None`
    прямо описывает контракт "не передано — берём базовую цену товара".
    Ни `create()`, ни `update()` даже не передавали `base_price` в эту
    функцию — фолбэка не существовало физически, а не просто не
    срабатывало. `ProductFormModal.tsx` сейчас всегда сам разрешает цену
    на фронте перед отправкой (`v.price ? Number(v.price) : Number(basePrice)`),
    поэтому через обычную форму это не проявлялось — но это тихий "0 сум"
    для ЛЮБОГО прямого вызова API без явной цены варианта, а не только
    гипотетический случай.
    """
    rows = []
    for idx, v in enumerate(variants):
        stock = v.stock
        rows.append(
            ProductVariant(
                size=v.size,
                color_name=v.color_name,
                color_hex=v.color_hex,
                sku=with_uniqueness_suffix(generate_sku(brand, v.size, v.color_name, idx + 1)),
                price=v.price if v.price is not None else base_price,
                compare_at_price=v.compare_at_price,
                stock=stock,
                availability=compute_availability(stock),
                is_active=True,
                images=_build_image_rows(v.images or [], product_names),
            )
        )
    return rows


def _names_by_locale(translations: list[ProductTranslationInput]) -> dict[Locale, str]:
    return {t.locale: t.fields.name for t in translations}


def _copy_image_rows(images: list[ProductImage]) -> list[ProductImage]:
    """
    Волна 3, п.B.6 техаудита от 2026-07-06: раньше в `duplicate()` этот же
    цикл (`ProductImage` + вложенные `alt_translations`) был написан вручную
    ДВАЖДЫ — один раз для изображений товара, второй раз внутри копирования
    каждого варианта. Не путать с `_build_image_rows()` выше: тот строит
    строки ИЗ Pydantic `ProductImageInput` (создание/обновление товара
    клиентом), этот — копирует ИЗ уже существующих ORM-строк (дубликат
    Волна 3, п.C.3 техаудита: `img.srcset` здесь — уже сырой JSON
    (`list[dict] | None`), читаемый напрямую с ORM-строки оригинала,
    поэтому копируется как есть, без прогона через `_srcset_to_json()`
    (та функция — для конвертации ИЗ объектов сущностей, а не JSON-в-JSON).
    """
    return [
        ProductImage(
            url=img.url,
            srcset=img.srcset,
            order=img.order,
            is_primary=img.is_primary,
            alt_translations=[
                ProductImageAltTranslation(locale=a.locale, alt=a.alt) for a in img.alt_translations
            ],
        )
        for img in images
    ]


class SQLAlchemyProductRepository:
    """Реализует протокол `IProductRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_page(self, query: ProductQuery) -> ProductPage:
        """
        Заменяет прежний `find_all()` (волна 1, п.1.1): фильтрация, сортировка
        и пагинация выполняются в SQL, а не Python-циклами после полной
        загрузки таблицы.

        Двухшаговая стратегия:
        1. Лёгкий запрос ТОЛЬКО по `products.id` с применёнными фильтрами,
           сортировкой и `LIMIT`/`OFFSET` — определяет, какие именно строки
           попадают на страницу, без подгрузки связей.
        2. Полная выборка `ProductORM` по этим id (с уже настроенным на
           модели `lazy="selectin"` для variants/images/translations —
           см. докстринг `db/models/product.py`) — batch-запросы только на
           те несколько товаров, что реально попали на страницу, а не на
           весь каталог.

        Порядок из шага 1 переносится на результат шага 2 вручную, так как
        SQL `WHERE id IN (...)` не гарантирует порядок строк.
        """
        id_query = select(ProductORM.id).where(ProductORM.deleted_at.is_(None))
        id_query = self._apply_filters(id_query, query)

        total = await self._count(id_query)

        id_query = self._apply_sort(id_query, query)
        if query.limit is not None:
            id_query = id_query.limit(query.limit).offset(query.offset)
        elif query.offset:
            id_query = id_query.offset(query.offset)

        id_result = await self._session.execute(id_query)
        ordered_ids = list(id_result.scalars().all())
        if not ordered_ids:
            return ProductPage(items=[], total=total)

        rows_result = await self._session.execute(
            select(ProductORM).where(ProductORM.id.in_(ordered_ids))
        )
        by_id = {row.id: row for row in rows_result.scalars().unique().all()}
        ordered_rows = [by_id[i] for i in ordered_ids if i in by_id]
        return ProductPage(items=[product_orm_to_domain(row) for row in ordered_rows], total=total)

    async def count_by_category(self, status: ProductStatus | None = None) -> dict[uuid.UUID, int]:
        query = select(ProductORM.category_id, func.count(ProductORM.id)).where(
            ProductORM.deleted_at.is_(None)
        )
        if status is not None:
            query = query.where(ProductORM.status == status)
        query = query.group_by(ProductORM.category_id)
        result = await self._session.execute(query)
        return {row[0]: row[1] for row in result.all()}

    async def get_catalog_facets(self) -> ProductFacets:
        """
        Три лёгких SELECT DISTINCT — намеренно НЕ переиспользует find_page()/
        ProductQuery: тому запросу пришлось бы вернуть (и потом выбросить)
        сами товары ради вычисления distinct-значений на Python-стороне,
        то есть ровно то избыточное чтение, которого волна 1 (find_page)
        специально избегает. Только активные, неудалённые товары — бренд
        снятого с продажи товара не должен предлагаться как фильтр.
        """
        active_product = and_(
            ProductORM.status == ProductStatus.ACTIVE, ProductORM.deleted_at.is_(None)
        )

        brands_result = await self._session.execute(
            select(ProductORM.brand).where(active_product).distinct().order_by(ProductORM.brand)
        )
        brands = [row[0] for row in brands_result.all()]

        # DISTINCT ON (Postgres) — один цвет может быть записан с разным hex
        # в разных товарах (неаккуратный ввод данных); берём один
        # детерминированный hex на имя цвета, а не дублируем имя несколько раз.
        colors_result = await self._session.execute(
            select(ProductVariant.color_name, ProductVariant.color_hex)
            .join(ProductORM, ProductORM.id == ProductVariant.product_id)
            .where(ProductVariant.is_active.is_(True), active_product)
            .distinct(ProductVariant.color_name)
            .order_by(ProductVariant.color_name, ProductVariant.color_hex)
        )
        colors = [ColorFacet(name=row[0], hex=row[1]) for row in colors_result.all()]

        sizes_result = await self._session.execute(
            select(ProductVariant.size)
            .join(ProductORM, ProductORM.id == ProductVariant.product_id)
            .where(ProductVariant.is_active.is_(True), active_product)
            .distinct()
        )
        sizes = sort_facet_sizes([row[0] for row in sizes_result.all()])

        return ProductFacets(brands=brands, colors=colors, sizes=sizes)

    @staticmethod
    def _apply_filters(id_query: Select[Any], query: ProductQuery) -> Select[Any]:
        if query.status is not None:
            id_query = id_query.where(ProductORM.status == query.status)
        if query.category_id is not None:
            id_query = id_query.where(ProductORM.category_id == query.category_id)
        if query.brands:
            id_query = id_query.where(ProductORM.brand.in_(query.brands))
        if query.is_new:
            id_query = id_query.where(ProductORM.is_new.is_(True))
        if query.season is not None:
            # 2026-08-11: Season.ALL — товар, актуальный круглый год
            # (базовая вещь/аксессуар), поэтому он должен оставаться видимым
            # при фильтре по ЛЮБОМУ конкретному сезону, а не только когда
            # явно выбрано "все сезоны" (что на фронте вообще не отдельный
            # вариант фильтра — см. докстринг ProductQuery.season).
            id_query = id_query.where(
                or_(ProductORM.season == query.season, ProductORM.season == Season.ALL)
            )
        if query.ids is not None:
            id_query = id_query.where(ProductORM.id.in_(query.ids))
        if query.exclude_id is not None:
            id_query = id_query.where(ProductORM.id != query.exclude_id)

        if query.sizes:
            id_query = id_query.where(
                exists().where(
                    and_(
                        ProductVariant.product_id == ProductORM.id,
                        ProductVariant.is_active.is_(True),
                        ProductVariant.size.in_(query.sizes),
                    )
                )
            )
        if query.colors:
            id_query = id_query.where(
                exists().where(
                    and_(
                        ProductVariant.product_id == ProductORM.id,
                        ProductVariant.is_active.is_(True),
                        ProductVariant.color_name.in_(query.colors),
                    )
                )
            )
        if query.in_stock_only:
            id_query = id_query.where(
                exists().where(
                    and_(
                        ProductVariant.product_id == ProductORM.id,
                        ProductVariant.is_active.is_(True),
                        ProductVariant.stock > 0,
                    )
                )
            )
        if query.is_sale:
            id_query = id_query.where(
                exists().where(
                    and_(
                        ProductVariant.product_id == ProductORM.id,
                        ProductVariant.is_active.is_(True),
                        ProductVariant.compare_at_price.isnot(None),
                    )
                )
            )

        if query.min_price is not None or query.max_price is not None:
            price_conditions = [
                ProductVariant.product_id == ProductORM.id,
                ProductVariant.is_active.is_(True),
            ]
            if query.min_price is not None:
                price_conditions.append(ProductVariant.price >= query.min_price)
            if query.max_price is not None:
                price_conditions.append(ProductVariant.price <= query.max_price)
            id_query = id_query.where(exists().where(and_(*price_conditions)))

        if query.search:
            # Волна 3, п.D.1 техаудита от 2026-07-06: поиск по названию/
            # описанию ТЕКУЩЕЙ локали (`search_vector`, generated column —
            # см. ProductTranslation) ИЛИ по бренду (простой ILIKE — короткие
            # точные строки, полнотекстовый поиск для них избыточен).
            ts_query = func.plainto_tsquery("simple", query.search)
            id_query = id_query.where(
                or_(
                    ProductORM.brand.ilike(f"%{query.search}%"),
                    exists().where(
                        and_(
                            ProductTranslation.product_id == ProductORM.id,
                            ProductTranslation.locale == query.search_locale,
                            ProductTranslation.search_vector.op("@@")(ts_query),
                        )
                    ),
                )
            )
        return id_query

    @staticmethod
    def _apply_sort(id_query: Select[Any], query: ProductQuery) -> Select[Any]:
        sort = query.sort
        if sort in ("price_asc", "price_desc"):
            min_price = (
                select(func.min(ProductVariant.price))
                .where(
                    ProductVariant.product_id == ProductORM.id,
                    ProductVariant.is_active.is_(True),
                )
                .scalar_subquery()
            )
            price_expr = func.coalesce(min_price, ProductORM.base_price)
            if sort == "price_asc":
                return id_query.order_by(price_expr.asc(), ProductORM.created_at.desc())
            return id_query.order_by(price_expr.desc(), ProductORM.created_at.desc())

        if query.search and sort in (None, "relevance"):
            # Волна 3, п.D.1: активный поиск без явно запрошенной другой
            # сортировки — по релевантности (`ts_rank_cd`), а не по дате
            # создания. Товары, совпавшие ТОЛЬКО по бренду (не по
            # tsvector-полю), получают ранг 0 — не поднимаются искусственно
            # выше по релевантности, но остаются доступны сортировкой по
            # дате внутри одинакового (нулевого) ранга.
            ts_query = func.plainto_tsquery("simple", query.search)
            rank = (
                select(func.max(func.ts_rank_cd(ProductTranslation.search_vector, ts_query)))
                .where(
                    ProductTranslation.product_id == ProductORM.id,
                    ProductTranslation.locale == query.search_locale,
                )
                .scalar_subquery()
            )
            return id_query.order_by(func.coalesce(rank, 0.0).desc(), ProductORM.created_at.desc())

        # 'newest' / 'popular' / None (без активного поиска) — прежнее
        # поведение ProductService.ts: порядок не трогаем, всегда по дате
        # создания (нет поля популярности).
        return id_query.order_by(ProductORM.created_at.desc())

    async def _count(self, id_query: Select[Any]) -> int:
        count_query = select(func.count()).select_from(id_query.subquery())
        result = await self._session.execute(count_query)
        return result.scalar_one()

    async def find_by_id(self, id: uuid.UUID) -> Product | None:
        orm = await self._get_active_orm(id)
        return product_orm_to_domain(orm) if orm else None

    async def find_by_slug(self, slug: str) -> Product | None:
        result = await self._session.execute(
            select(ProductORM).where(ProductORM.slug == slug, ProductORM.deleted_at.is_(None))
        )
        orm = result.unique().scalar_one_or_none()
        return product_orm_to_domain(orm) if orm else None

    async def create(self, input: ProductCreateInput) -> Product:
        ru_name = next((t.fields.name for t in input.translations if t.locale == "ru"), "product")
        slug = await self._unique_slug(input.slug or slugify(ru_name))
        product_names = _names_by_locale(input.translations)

        orm = ProductORM(
            slug=slug,
            category_id=input.category_id,
            brand=input.brand,
            base_price=input.base_price,
            status=input.status,
            is_new=input.is_new,
            is_trending=False,  # никогда не задаётся при создании — порт LocalProductRepository.ts
            is_featured=input.is_featured,
            season=input.season,
            tags=[input.brand.lower()],
            translations=_build_translation_rows(input.translations),
            seo=_build_seo_rows(input.seo),
            images=_build_image_rows(input.images, product_names),
            variants=_build_variant_rows(
                input.brand, input.variants, product_names, input.base_price
            ),
        )
        self._session.add(orm)
        await self._session.commit()

        created = await self.find_by_id(orm.id)
        assert created is not None  # noqa: S101 — только что создали в этой же транзакции
        return created

    async def update(self, id: uuid.UUID, input: ProductUpdateInput) -> Product:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise NotFoundError(f"Товар {id} не найден")

        translations = input.translations
        if translations is not None:
            orm.translations = _build_translation_rows(translations)
        if input.seo is not None:
            orm.seo = _build_seo_rows(input.seo)

        current_names = (
            _names_by_locale(translations)
            if translations is not None
            else {t.locale: t.name for t in orm.translations}
        )

        if input.images is not None:
            orm.images = _build_image_rows(input.images, current_names)
        if input.variants is not None:
            orm.variants = _build_variant_rows(
                input.brand or orm.brand,
                input.variants,
                current_names,
                input.base_price if input.base_price is not None else orm.base_price,
            )

        if input.brand is not None:
            orm.brand = input.brand
        if input.category_id is not None:
            orm.category_id = input.category_id
        if input.base_price is not None:
            orm.base_price = input.base_price
        if input.status is not None:
            orm.status = input.status
        if input.is_new is not None:
            orm.is_new = input.is_new
        if input.is_featured is not None:
            orm.is_featured = input.is_featured
        if input.season is not None:
            orm.season = input.season
        if input.slug is not None and input.slug != orm.slug:
            orm.slug = await self._unique_slug(input.slug, exclude_id=id)

        try:
            await self._session.commit()
        except IntegrityError as exc:
            await self._session.rollback()
            # Реальная защита, которой не могло быть в localStorage: замена
            # вариантов невозможна, если по старым уже есть Order/SalesRecord
            # (FK RESTRICT). Деактивируйте вариант вместо удаления.
            raise ConflictError(
                "Нельзя заменить варианты товара — по ним уже есть история "
                "заказов или продаж. Деактивируйте вариант вместо удаления."
            ) from exc

        updated = await self.find_by_id(id)
        assert updated is not None  # noqa: S101
        return updated

    async def delete(self, id: uuid.UUID) -> None:
        """Soft-delete (SoftDeleteMixin, Фаза B) — товар скрывается, история заказов сохраняется."""
        orm = await self._get_active_orm(id)
        if orm is None:
            return
        orm.deleted_at = datetime.now(UTC)
        await self._session.commit()

    async def duplicate(self, id: uuid.UUID) -> Product:
        original = await self._get_active_orm(id)
        if original is None:
            raise NotFoundError(f"Товар {id} не найден")

        timestamp_ms = int(datetime.now(UTC).timestamp() * 1000)
        new_slug = await self._unique_slug(f"{original.slug}-copy-{timestamp_ms}")

        copy = ProductORM(
            slug=new_slug,
            category_id=original.category_id,
            brand=original.brand,
            base_price=original.base_price,
            status="draft",
            is_new=original.is_new,
            is_trending=original.is_trending,
            is_featured=original.is_featured,
            season=original.season,
            tags=list(original.tags),
            translations=[
                ProductTranslation(
                    locale=t.locale,
                    name=f"{t.name} (копия)",
                    description=t.description,
                    composition=t.composition,
                    care_instructions=t.care_instructions,
                )
                for t in original.translations
            ],
            seo=[
                ProductSeoTranslation(
                    locale=s.locale,
                    meta_title=s.meta_title,
                    meta_description=s.meta_description,
                    keywords=list(s.keywords) if s.keywords else None,
                    canonical=s.canonical,
                    og_image=s.og_image,
                )
                for s in original.seo
            ],
            images=_copy_image_rows(original.images),
            variants=[
                ProductVariant(
                    size=v.size,
                    color_name=v.color_name,
                    color_hex=v.color_hex,
                    # SKU уникален в БД (требование 5/10) — localStorage-версия
                    # копировала SKU как есть, здесь это привело бы к
                    # IntegrityError, поэтому минтим новый суффикс.
                    sku=f"{v.sku}-COPY-{idx + 1}",
                    price=v.price,
                    compare_at_price=v.compare_at_price,
                    stock=v.stock,
                    availability=v.availability,
                    is_active=v.is_active,
                    images=_copy_image_rows(v.images),
                )
                for idx, v in enumerate(original.variants)
            ],
        )
        self._session.add(copy)
        await self._session.commit()

        created = await self.find_by_id(copy.id)
        assert created is not None  # noqa: S101
        return created

    async def adjust_variant_stock(
        self, product_id: uuid.UUID, variant_id: uuid.UUID, new_stock: int
    ) -> Product:
        orm = await self._get_active_orm(product_id)
        if orm is None:
            raise NotFoundError(f"Товар {product_id} не найден")

        variant = next((v for v in orm.variants if v.id == variant_id), None)
        if variant is None:
            raise NotFoundError(f"Вариант {variant_id} не найден")

        stock = max(0, new_stock)
        variant.stock = stock
        variant.availability = compute_availability(stock)
        await self._session.commit()

        updated = await self.find_by_id(product_id)
        assert updated is not None  # noqa: S101
        return updated

    async def apply_discount_to_product(
        self, product_id: uuid.UUID, discount_type: DiscountType, value: int
    ) -> None:
        orm = await self._get_active_orm(product_id)
        if orm is None:
            return  # см. докстринг в IProductRepository — товар мог быть удалён к моменту сверки
        for variant in orm.variants:
            if not variant.is_active:
                continue
            original_price = variant.price
            variant.compare_at_price = original_price
            variant.price = max(
                0, original_price - calculate_discount_amount(discount_type, value, original_price)
            )
        await self._session.commit()

    async def revert_discount_for_product(self, product_id: uuid.UUID) -> None:
        orm = await self._get_active_orm(product_id)
        if orm is None:
            return
        for variant in orm.variants:
            if variant.compare_at_price is not None:
                variant.price = variant.compare_at_price
                variant.compare_at_price = None
        await self._session.commit()

    async def _unique_slug(self, base_slug: str, exclude_id: uuid.UUID | None = None) -> str:
        slug = base_slug
        suffix = 1
        while await self._slug_exists(slug, exclude_id):
            suffix += 1
            slug = f"{base_slug}-{suffix}"
        return slug

    async def _slug_exists(self, slug: str, exclude_id: uuid.UUID | None) -> bool:
        query = select(func.count(ProductORM.id)).where(
            ProductORM.slug == slug, ProductORM.deleted_at.is_(None)
        )
        if exclude_id is not None:
            query = query.where(ProductORM.id != exclude_id)
        result = await self._session.execute(query)
        return result.scalar_one() > 0

    async def _get_active_orm(self, id: uuid.UUID) -> ProductORM | None:
        result = await self._session.execute(
            select(ProductORM).where(ProductORM.id == id, ProductORM.deleted_at.is_(None))
        )
        return result.unique().scalar_one_or_none()
