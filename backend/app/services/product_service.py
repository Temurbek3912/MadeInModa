"""
Зеркало `ProductService.ts`. Компоненты/роутеры не обращаются к репозиторию
напрямую — только через этот сервис, как и на фронте.

Единственное системное дополнение к перенесённой логике — запись в
`ActivityLog` после успешных мутаций (create/update/remove/duplicate/
adjustVariantStock). На фронте этого не было вообще (localStorage не вёл
аудит); здесь это прямая реализация требования 7 (AuditLog), а не
расхождение с уже перенесённой бизнес-логикой.

Текущий охват diff'а в `update()`: `base_price` и `status` — два поля,
прямо влияющие на витрину и доступность товара, поэтому самые ценные для
аудита. Полный per-field diff по всем переводам/вариантам — кандидат на
расширение позже, не блокирует эту фазу.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from app.core.queue import safe_enqueue
from app.domain.entities.product import Product
from app.domain.enums import (
    WORSENING_STOCK_TRANSITIONS,
    ActivityAction,
    ActivityEntityType,
    Locale,
    ProductStatus,
    Season,
)
from app.repositories.interfaces.category_repository import ICategoryRepository
from app.repositories.interfaces.order_repository import IOrderRepository
from app.repositories.interfaces.product_repository import (
    IProductRepository,
    ProductFacets,
    ProductQuery,
)
from app.schemas.mappers.product_mapper import to_product_dto, to_product_summary_dto
from app.schemas.pagination import PagedResult
from app.schemas.product import (
    ProductCreateInput,
    ProductDTO,
    ProductSummaryDTO,
    ProductUpdateInput,
)
from app.services.activity_log_service import ActivityLogService
from app.tasks.notifications import send_low_stock_alert

DEFAULT_PAGE_SIZE = 24
MAX_PAGE_SIZE = 100
DEFAULT_ADMIN_PAGE_SIZE = 50
MAX_ADMIN_PAGE_SIZE = 200


@dataclass(kw_only=True)
class ProductFilters:
    """Внутреннее представление query-параметров каталога — не Pydantic-схема."""

    category_slug: str | None = None
    brands: list[str] | None = None
    sizes: list[str] | None = None
    colors: list[str] | None = None
    in_stock_only: bool = False
    is_new: bool = False
    is_sale: bool = False
    season: Season | None = None  # 2026-08-11: см. докстринг ProductQuery.season
    min_price: int | None = None  # 2026-07, фаза 3 бэклога, п.10
    max_price: int | None = None
    sort: str | None = None  # 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'relevance'
    search: str | None = None  # волна 3, п.D.1 техаудита от 2026-07-06
    # 2026-11-05: выборка конкретных товаров (избранное, «недавно смотрели») — раньше фронтенд ради
    # этого выгружал ВЕСЬ каталог и фильтровал у себя. `None` — фильтра нет; `[]` — пусто.
    ids: list[uuid.UUID] | None = None


_SEASON_ROTATION: dict[Season, Season] = {
    Season.WINTER: Season.AUTUMN,
    Season.AUTUMN: Season.SUMMER,
    Season.SUMMER: Season.SPRING,
    Season.SPRING: Season.WINTER,
}


def get_previous_season(season: Season) -> Season:
    """
    Зеркало `getPreviousSeason()` из `frontend/src/core/domain/Product.ts` —
    2026-08-11, фаза "сезоны". Порядок ротации для fallback в
    `get_related()` ниже: если в активном сезоне не хватает товаров —
    добираем ПРЕДЫДУЩИМ сезоном в цикле (зима → добор осенью, не следующим
    по календарю), а не показываем пустую/куцую секцию. `Season.ALL` на
    вход не подаётся — вызывающий код (get_related) сам не зовёт это для
    товаров без сезона, поэтому KeyError здесь означал бы баг на стороне
    вызывающего, а не ситуацию, которую стоит тихо проглатывать.
    """
    return _SEASON_ROTATION[season]


class ProductService:
    def __init__(
        self,
        product_repository: IProductRepository,
        category_repository: ICategoryRepository,
        activity_log: ActivityLogService,
        order_repository: IOrderRepository,
    ) -> None:
        self._products = product_repository
        self._categories = category_repository
        self._activity_log = activity_log
        # 2026-08-11, "также покупают с этим" (get_also_bought ниже) — до
        # этого ProductService не знал про заказы вообще, единственная
        # причина этой зависимости именно здесь.
        self._orders = order_repository

    async def list_public(
        self, locale: Locale, *, page: int = 1, page_size: int = DEFAULT_PAGE_SIZE
    ) -> PagedResult[ProductSummaryDTO]:
        page_size = min(page_size, MAX_PAGE_SIZE)
        result = await self._products.find_page(
            ProductQuery(
                status=ProductStatus.ACTIVE,
                sort="newest",
                limit=page_size,
                offset=(page - 1) * page_size,
            )
        )
        return PagedResult(
            items=[to_product_summary_dto(p, locale) for p in result.items], total=result.total
        )

    async def get_catalog_facets(self) -> ProductFacets:
        """
        Реальные бренды/цвета/размеры каталога — для фильтров витрины и
        бегущей строки брендов на главной (2026-07, фаза 1 п.5 бэклога).
        Тонкая делегация, как и весь остальной сервис — вся агрегирующая
        логика в репозитории (см. get_catalog_facets() там).
        """
        return await self._products.get_catalog_facets()

    async def list_filtered(
        self,
        locale: Locale,
        filters: ProductFilters,
        *,
        page: int = 1,
        page_size: int = DEFAULT_PAGE_SIZE,
    ) -> PagedResult[ProductSummaryDTO]:
        """
        БЫЛО: `find_all()` грузил всю таблицу товаров, фильтрация (категория/
        бренд/размер/цвет/наличие/акция) и сортировка по цене выполнялись в
        Python уже после полной загрузки — при большом каталоге это не
        «медленно», а нерабочее состояние (волна 1, п.1.1 техаудита).
        СТАЛО: все фильтры и сортировка транслируются в SQL через
        `ProductQuery`/`find_page()`, `LIMIT`/`OFFSET` ограничивают объём
        данных, идущий по сети, одной страницей.
        """
        category_id: uuid.UUID | None = None
        if filters.category_slug:
            category = await self._categories.find_by_slug(filters.category_slug)
            if category:
                category_id = category.id
            # Категория с таким slug не найдена — фильтр по категории не
            # применяется (то же поведение, что было в ProductService.ts).

        page_size = min(page_size, MAX_PAGE_SIZE)
        result = await self._products.find_page(
            ProductQuery(
                status=ProductStatus.ACTIVE,
                category_id=category_id,
                brands=filters.brands,
                sizes=filters.sizes,
                colors=filters.colors,
                in_stock_only=filters.in_stock_only,
                is_new=filters.is_new,
                is_sale=filters.is_sale,
                season=filters.season,
                min_price=filters.min_price,
                max_price=filters.max_price,
                sort=filters.sort,
                search=filters.search,
                search_locale=locale,
                ids=filters.ids,
                limit=page_size,
                offset=(page - 1) * page_size,
            )
        )
        return PagedResult(
            items=[to_product_summary_dto(p, locale) for p in result.items], total=result.total
        )

    async def to_dto(self, product: Product, locale: Locale) -> ProductDTO | None:
        """
        Публичный helper: domain `Product` (уже полученный из репозитория,
        например после create/update/duplicate) -> `ProductDTO`. Нужен
        роутеру, чтобы не дублировать подгрузку категории на каждый
        мутирующий эндпоинт.
        """
        category = await self._categories.find_by_id(product.category_id)
        if category is None:
            return None
        return to_product_dto(product, category, locale)

    async def get_domain_by_id(self, id: uuid.UUID) -> Product | None:
        """
        Публичный passthrough к репозиторию, отдающий "сырую" domain-модель
        (не DTO). Нужен другим сервисам (например, `SalesRecordService`),
        которым нужен актуальный `stock` варианта перед его изменением —
        аналог того, как `SalesRecordService.ts` зависит от `ProductService`
        напрямую, а не только от DTO-слоя.
        """
        return await self._products.find_by_id(id)

    async def get_domain_by_slug(self, slug: str) -> Product | None:
        """
        Интеграция frontend+backend (2026-07): `IProductRepository.findBySlug()`
        на фронте возвращает полный (мультиязычный) `Product`, не
        `locale`-resolved DTO — сигнатура интерфейса не принимает `locale`
        вообще (резолвинг происходит уже на фронте, в `toProductDTO`). В
        отличие от `get_by_slug()` (публичная витрина) здесь НЕ фильтруем по
        `status == ACTIVE` — это админский путь (форма редактирования по
        slug), черновики/архив тоже должны быть доступны для правки.
        """
        return await self._products.find_by_slug(slug)

    async def get_by_slug(self, slug: str, locale: Locale) -> ProductDTO | None:
        product = await self._products.find_by_slug(slug)
        if product is None or product.status != ProductStatus.ACTIVE:
            return None
        return await self.to_dto(product, locale)

    async def get_related(
        self, product: ProductDTO, locale: Locale, limit: int = 4
    ) -> list[ProductSummaryDTO]:
        """
        2026-08-11, фаза "сезоны": раньше — только категория (see history).
        Теперь, если у `product` задан конкретный сезон (не 'all'), сначала
        предпочитаем товары ТОГО ЖЕ сезона той же категории (ProductQuery.season
        уже сам включает 'all'-товары — см. докстринг там), и если не
        набралось `limit` — добираем предыдущим сезоном в ротации
        (get_previous_season), и только если ВСЁ ЕЩЁ не хватает — категория
        целиком без фильтра по сезону. Лучше показать что-то похожее не
        совсем того сезона, чем пустую секцию "Похожие товары".
        """
        if product.season is Season.ALL:
            result = await self._products.find_page(
                ProductQuery(
                    status=ProductStatus.ACTIVE,
                    category_id=product.category_id,
                    exclude_id=product.id,
                    sort="newest",
                    limit=limit,
                )
            )
            return [to_product_summary_dto(p, locale) for p in result.items]

        collected: list[Product] = []
        seen_ids: set[uuid.UUID] = set()

        async def _collect(season: Season | None) -> None:
            remaining = limit - len(collected)
            if remaining <= 0:
                return
            page = await self._products.find_page(
                ProductQuery(
                    status=ProductStatus.ACTIVE,
                    category_id=product.category_id,
                    exclude_id=product.id,
                    season=season,
                    sort="newest",
                    limit=remaining + len(seen_ids),  # с запасом на дубликаты, отфильтруем ниже
                )
            )
            for p in page.items:
                if len(collected) >= limit:
                    break
                if p.id not in seen_ids:
                    seen_ids.add(p.id)
                    collected.append(p)

        await _collect(product.season)
        if len(collected) < limit:
            await _collect(get_previous_season(product.season))
        if len(collected) < limit:
            await _collect(None)

        return [to_product_summary_dto(p, locale) for p in collected]

    async def get_by_ids(self, ids: list[uuid.UUID], locale: Locale) -> list[ProductSummaryDTO]:
        if not ids:
            return []
        result = await self._products.find_page(ProductQuery(status=ProductStatus.ACTIVE, ids=ids))
        return [to_product_summary_dto(p, locale) for p in result.items]

    async def get_also_bought(
        self, product_id: uuid.UUID, locale: Locale, *, limit: int = 4
    ) -> list[ProductSummaryDTO]:
        """
        2026-08-11, "также покупают с этим" (по запросу владельца —
        НАСТОЯЩАЯ версия на истории заказов, не переименованное "похожие
        товары" по категории/сезону, см. get_related выше). Порог
        `min_orders=2` в find_co_purchased_product_ids — против случайных
        единичных совпадений. Пустой список — нормальный, ожидаемый исход
        для нового магазина/нового товара без набранной истории заказов;
        роутер/фронт в этом случае просто не показывают секцию, НЕ
        подставляют related-товары взамен (это была бы уже не эта фича).
        `find_page(..., ids=[...])` уже сам отсекает archived/draft — но не
        сохраняет порядок "популярнее сначала", который даёт SQL-запрос по
        заказам, поэтому пересобираем порядок вручную после.
        """
        co_purchased_ids = await self._orders.find_co_purchased_product_ids(product_id, limit=limit)
        if not co_purchased_ids:
            return []
        by_id = {p.id: p for p in await self.get_by_ids(co_purchased_ids, locale)}
        return [by_id[pid] for pid in co_purchased_ids if pid in by_id]

    async def list_all_for_admin(
        self, locale: Locale, *, page: int = 1, page_size: int = DEFAULT_ADMIN_PAGE_SIZE
    ) -> PagedResult[ProductDTO]:
        """
        TS-версия отдавала наружу `Product[]` (полная доменная модель, все
        локали сразу — мультиязычная форма редактирования сама выбирает нужную).
        Здесь — `ProductDTO[]`, разрешённые на одну локаль (по умолчанию ru):
        наш REST-контракт уже однолокальный везде (CamelModel/DTO-слой,
        Фаза C). Полноценный мультиязычный редактор — отдельный эндпоинт,
        не блокирует текущую фазу.

        Пагинация добавлена по той же причине, что и для публичного каталога
        (волна 1, п.1.1) — список для админки страдал от той же проблемы
        полной загрузки таблицы.
        """
        page_size = min(page_size, MAX_ADMIN_PAGE_SIZE)
        page_result = await self._products.find_page(
            ProductQuery(sort="newest", limit=page_size, offset=(page - 1) * page_size)
        )
        dtos = []
        for p in page_result.items:
            dto = await self.to_dto(p, locale)
            if dto is not None:
                dtos.append(dto)
        return PagedResult(items=dtos, total=page_result.total)

    async def list_all_for_admin_full(
        self, *, page: int = 1, page_size: int = DEFAULT_ADMIN_PAGE_SIZE
    ) -> PagedResult[Product]:
        """
        Интеграция frontend+backend (2026-07): реализует TODO из докстринга
        `list_all_for_admin()` выше — тот самый "отдельный эндпоинт" для
        мультиязычной формы редактирования. Возвращает доменные `Product` со
        всеми переводами сразу (маппинг в `ProductFullDTO` — на уровне
        роутера, см. `to_product_full_dto`), а не разрешённые на одну
        локаль. Та же пагинация, что и у `list_all_for_admin()` — список
        полных объектов не должен грузить таблицу целиком по той же причине
        (волна 1, п.1.1).
        """
        page_size = min(page_size, MAX_ADMIN_PAGE_SIZE)
        page_result = await self._products.find_page(
            ProductQuery(sort="newest", limit=page_size, offset=(page - 1) * page_size)
        )
        return PagedResult(items=page_result.items, total=page_result.total)

    async def create(
        self, input: ProductCreateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> Product:
        product = await self._products.create(input)
        label = input.translations[0].fields.name if input.translations else product.slug
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.PRODUCT,
            entity_id=product.id,
            entity_label=label,
            action=ActivityAction.CREATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        return product

    async def update(
        self,
        id: uuid.UUID,
        input: ProductUpdateInput,
        *,
        actor_id: uuid.UUID,
        actor_name: str,
    ) -> Product:
        before = await self._products.find_by_id(id)
        updated = await self._products.update(id, input)
        label = updated.translations[0].fields.name if updated.translations else updated.slug

        price_changed = (
            before is not None
            and input.base_price is not None
            and before.base_price != input.base_price
        )
        status_changed = (
            before is not None and input.status is not None and before.status != input.status
        )

        if price_changed and before is not None:
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.PRODUCT,
                entity_id=id,
                entity_label=label,
                action=ActivityAction.UPDATE,
                employee_id=actor_id,
                employee_name=actor_name,
                field="base_price",
                old_value=str(before.base_price),
                new_value=str(input.base_price),
            )
        if status_changed and before is not None and input.status is not None:
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.PRODUCT,
                entity_id=id,
                entity_label=label,
                action=ActivityAction.STATUS_CHANGE,
                employee_id=actor_id,
                employee_name=actor_name,
                field="status",
                old_value=before.status.value,
                new_value=input.status.value,
            )
        if not price_changed and not status_changed:
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.PRODUCT,
                entity_id=id,
                entity_label=label,
                action=ActivityAction.UPDATE,
                employee_id=actor_id,
                employee_name=actor_name,
            )

        return updated

    async def remove(self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str) -> None:
        product = await self._products.find_by_id(id)
        await self._products.delete(id)
        if product is not None:
            label = product.translations[0].fields.name if product.translations else product.slug
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.PRODUCT,
                entity_id=id,
                entity_label=label,
                action=ActivityAction.DELETE,
                employee_id=actor_id,
                employee_name=actor_name,
            )

    async def duplicate(self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str) -> Product:
        copy = await self._products.duplicate(id)
        label = copy.translations[0].fields.name if copy.translations else copy.slug
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.PRODUCT,
            entity_id=copy.id,
            entity_label=label,
            action=ActivityAction.CREATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        return copy

    async def adjust_variant_stock(
        self,
        product_id: uuid.UUID,
        variant_id: uuid.UUID,
        new_stock: int,
        *,
        actor_id: uuid.UUID,
        actor_name: str,
    ) -> Product:
        before = await self._products.find_by_id(product_id)
        before_variant = (
            next((v for v in before.variants if v.id == variant_id), None) if before else None
        )

        updated = await self._products.adjust_variant_stock(product_id, variant_id, new_stock)
        label = updated.translations[0].fields.name if updated.translations else updated.slug
        size = before_variant.size if before_variant else ""
        color = before_variant.color_name if before_variant else ""

        await self._activity_log.record_change(
            entity_type=ActivityEntityType.VARIANT,
            entity_id=variant_id,
            entity_label=f"{label} ({size}/{color})",
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
            field="stock",
            old_value=str(before_variant.stock) if before_variant else None,
            new_value=str(new_stock),
        )

        # 22.08.2026, по делегированию владельца (п.3 changelog'а от
        # 21.08, "думай сам"): предупреждаем сотрудников, когда товар
        # заканчивается. Порог "мало"/"закончился" НЕ переопределяется
        # здесь — берётся уже готовая `availability`, которую только что
        # пересчитал репозиторий (`compute_availability`, единый
        # источник истины и для бейджа на витрине). Триггерим ТОЛЬКО на
        # переход в худшую доступность, не на любое изменение остатка
        # внутри одной и той же категории — иначе штучный товар с
        # остатком 1-2 шт. слал бы сообщение на каждую продажу.
        after_variant = next((v for v in updated.variants if v.id == variant_id), None)
        before_availability = before_variant.availability if before_variant else None
        after_availability = after_variant.availability if after_variant else None
        if (
            after_variant is not None
            and (before_availability, after_availability) in WORSENING_STOCK_TRANSITIONS
        ):
            await safe_enqueue(
                send_low_stock_alert,
                str(product_id),
                label,
                f"{size}/{color}",
                new_stock,
            )
        return updated
