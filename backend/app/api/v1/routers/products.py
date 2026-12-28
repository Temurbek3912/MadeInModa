"""
Products router — тонкий HTTP-слой над ProductService.

GET-эндпоинты публичны (витрина), мутирующие — требуют RBAC.
Версионирование: /api/v1/products/...
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.deps import (
    CurrentUser,
    ProductServiceDep,
    ProductServiceReadonlyDep,
    require_permission,
)
from app.core.error_messages import error_message
from app.core.exceptions import NotFoundError
from app.domain.enums import Locale, Permission, Season
from app.schemas.mappers.product_mapper import to_product_full_dto
from app.schemas.pagination import Page, make_page
from app.schemas.product import (
    ColorFacetDTO,
    ProductCreateInput,
    ProductDTO,
    ProductFacetsDTO,
    ProductFullDTO,
    ProductSummaryDTO,
    ProductUpdateInput,
    StockAdjustmentInput,
)
from app.services.product_service import (
    MAX_ADMIN_PAGE_SIZE,
    MAX_PAGE_SIZE,
    ProductFilters,
)

router = APIRouter(prefix="/products", tags=["products"])

# ---------------------------------------------------------------------------
# Public (storefront)
# ---------------------------------------------------------------------------


def _parse_ids(raw: list[str] | None) -> list[UUID] | None:
    """`None` — параметр не передан; иначе только валидные UUID (мусор отбрасывается)."""
    if raw is None:
        return None
    parsed: list[UUID] = []
    for value in raw[:MAX_PAGE_SIZE]:
        try:
            parsed.append(UUID(value))
        except ValueError:
            continue
    return parsed


@router.get(
    "",
    response_model=Page[ProductSummaryDTO],
    summary="Каталог товаров (публичный, с пагинацией)",
)
async def list_products(
    service: ProductServiceReadonlyDep,
    locale: Locale = Query(Locale.RU),
    category: str | None = Query(None),
    brand: list[str] | None = Query(None),
    size: list[str] | None = Query(None),
    color: list[str] | None = Query(None),
    in_stock_only: bool = Query(False),
    is_new: bool = Query(False),
    is_sale: bool = Query(False),
    season: Season | None = Query(
        None, description="2026-08-11: 'all' у товара всегда проходит фильтр по любому сезону"
    ),
    min_price: int | None = Query(None, ge=0, description="Цена в сумах, 2026-07 фаза 3 п.10"),
    max_price: int | None = Query(None, ge=0),
    sort: str | None = Query(None),
    q: str | None = Query(None, description="Полнотекстовый поиск (название/описание/бренд)"),
    ids: list[str] | None = Query(
        None,
        alias="id",
        description=(
            "2026-11-05: только эти товары (повторяемый параметр `id`) — для избранного и "
            "«недавно смотрели». Значения, не являющиеся UUID, молча отбрасываются "
            "(id приходят из localStorage покупателя)."
        ),
    ),
    page: int = Query(1, ge=1),
    page_size: int = Query(24, ge=1, le=MAX_PAGE_SIZE),
) -> Page[ProductSummaryDTO]:
    filters = ProductFilters(
        category_slug=category,
        brands=brand,
        sizes=size,
        colors=color,
        in_stock_only=in_stock_only,
        is_new=is_new,
        is_sale=is_sale,
        season=season,
        min_price=min_price,
        max_price=max_price,
        sort=sort,
        search=q,
        ids=_parse_ids(ids),
    )
    result = await service.list_filtered(locale, filters, page=page, page_size=page_size)
    return make_page(result.items, page=page, page_size=page_size, total_items=result.total)


@router.get(
    "/admin",
    response_model=Page[ProductDTO],
    summary="Все товары для администратора (с пагинацией)",
)
async def list_products_admin(
    service: ProductServiceDep,
    locale: Locale = Query(Locale.RU),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=MAX_ADMIN_PAGE_SIZE),
    current_user: Annotated[
        CurrentUser, Depends(require_permission(Permission.PRODUCTS_VIEW))
    ] = ...,  # type: ignore[assignment]
) -> Page[ProductDTO]:
    result = await service.list_all_for_admin(locale, page=page, page_size=page_size)
    return make_page(result.items, page=page, page_size=page_size, total_items=result.total)


@router.get(
    "/full",
    response_model=Page[ProductFullDTO],
    summary="Список товаров со всеми переводами сразу (для findAll() на фронтенде)",
)
async def list_products_full(
    service: ProductServiceDep,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=MAX_ADMIN_PAGE_SIZE),
) -> Page[ProductFullDTO]:
    """
    ВАЖНО: зарегистрирован ДО `GET /{slug}` намеренно — иначе `/products/full`
    было бы перехвачено более общим `{slug}` (и просто вернуло бы 404
    "товар не найден", а не дошло бы до этого обработчика).

    Публичный (без RBAC) — сознательное решение, а не недосмотр: этот
    эндпоинт используют И админ-панель (форма редактирования), И публичная
    статическая генерация страниц на фронтенде (`generateStaticParams` для
    `/[locale]/catalog/[category]` вызывает `findAll()` на этапе сборки, без
    залогиненного пользователя вообще). Раскрывает те же данные, что и так
    видны через `translations`/`seo` на локале-resolved публичных
    эндпоинтах — просто все 3 локали сразу, а не одна. Ровно та же модель
    доступа, что была у localStorage-версии (`LocalProductRepository.ts`) —
    там `findAll()` тоже не имел контроля доступа технически.
    """
    result = await service.list_all_for_admin_full(page=page, page_size=page_size)
    items = [to_product_full_dto(p) for p in result.items]
    return make_page(items, page=page, page_size=page_size, total_items=result.total)


@router.get(
    "/{id}/full",
    response_model=ProductFullDTO,
    summary="Товар со всеми переводами сразу (для формы редактирования)",
)
async def get_product_full(id: UUID, service: ProductServiceDep) -> ProductFullDTO:
    """
    Интеграция frontend+backend (2026-07): `ProductDTO`/`GET /products/{slug}`
    resolved на одну локаль — то, что нужно витрине. Форма редактирования
    товара на фронте (`ProductFormModal`) заполняет поля для ru/uz/en
    ОДНОВРЕМЕННО — ей нужен весь `Product` со всеми переводами сразу, не
    прочитанный под конкретный язык.

    Публичный — см. докстринг `GET /products/full` выше (та же причина).

    Не конфликтует по маршрутизации с `GET /{slug}` (разное число сегментов
    пути), в отличие от `/full` выше — здесь порядок регистрации неважен,
    но оставлен рядом с `/full` для целостности восприятия кода.
    """
    product = await service.get_domain_by_id(id)
    if product is None:
        raise NotFoundError("Товар не найден")
    return to_product_full_dto(product)


@router.get(
    "/by-slug/{slug}/full",
    response_model=ProductFullDTO,
    summary="Товар по slug со всеми переводами сразу (для findBySlug() на фронтенде)",
)
async def get_product_full_by_slug(slug: str, service: ProductServiceDep) -> ProductFullDTO:
    """
    `IProductRepository.findBySlug()` на фронте не принимает `locale`
    вообще (резолвинг — на фронте, в `toProductDTO`), поэтому ему нужен
    полный `Product`, как и `findById()` выше. `/by-slug/` в пути — не
    конфликтует по маршрутизации с `GET /{slug}` (разное число сегментов).
    """
    product = await service.get_domain_by_slug(slug)
    if product is None:
        raise NotFoundError("Товар не найден")
    return to_product_full_dto(product)


@router.get(
    "/facets",
    response_model=ProductFacetsDTO,
    summary="Реальные бренды/цвета/размеры каталога (публичный, для фильтров и главной страницы)",
)
async def get_product_facets(service: ProductServiceReadonlyDep) -> ProductFacetsDTO:
    """
    ВАЖНО: зарегистрирован ДО `GET /{slug}` намеренно — та же причина, что
    у `GET /full` выше: иначе `/products/facets` было бы перехвачено более
    общим `{slug}` и вернуло бы 404 "товар не найден".

    2026-07, фаза 1 п.5 бэклога: раньше фильтры каталога и бегущая строка
    брендов на главной странице фронтенда были захардкожены (демо-список,
    включавший тестовые бренды вроде ZARA/H&M) и не имели отношения к
    реальным товарам в БД. Публичный (без RBAC) — тот же уровень доступа,
    что и у самого каталога (`GET /products`), просто агрегированные
    значения вместо списка товаров.
    """
    facets = await service.get_catalog_facets()
    return ProductFacetsDTO(
        brands=facets.brands,
        colors=[ColorFacetDTO(name=c.name, hex=c.hex) for c in facets.colors],
        sizes=facets.sizes,
    )


@router.get(
    "/{id}/also-bought",
    response_model=list[ProductSummaryDTO],
    summary="Также покупают с этим (публичный, по истории заказов)",
)
async def get_also_bought(
    id: UUID,
    service: ProductServiceReadonlyDep,
    locale: Locale = Query(Locale.RU),
    limit: int = Query(4, ge=1, le=20),
) -> list[ProductSummaryDTO]:
    """
    2026-08-11, по запросу владельца — НАСТОЯЩАЯ версия на истории
    заказов (не переименованное "похожие товары", см. get_related в
    ProductService). Не конфликтует по маршрутизации с `GET /{slug}`
    (разное число сегментов пути), см. докстринг `/{id}/full` выше.

    Пустой список (200, не 404) — нормальный исход для товара без
    достаточной истории совместных покупок, не ошибка.
    """
    return await service.get_also_bought(id, locale, limit=limit)


@router.get("/{slug}", response_model=ProductDTO, summary="Товар по slug (публичный)")
async def get_product(
    slug: str,
    service: ProductServiceReadonlyDep,
    locale: Locale = Query(Locale.RU),
) -> ProductDTO:
    dto = await service.get_by_slug(slug, locale)
    if dto is None:
        raise NotFoundError(f"{error_message('product_not_found', locale)} ('{slug}')")
    return dto


# ---------------------------------------------------------------------------
# Admin mutations (require PRODUCTS_MANAGE)
# ---------------------------------------------------------------------------


@router.post(
    "",
    response_model=ProductDTO,
    status_code=status.HTTP_201_CREATED,
    summary="Создать товар",
)
async def create_product(
    body: ProductCreateInput,
    service: ProductServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.PRODUCTS_MANAGE))],
    locale: Locale = Query(Locale.RU),
) -> ProductDTO:
    product = await service.create(
        body, actor_id=current_user.id, actor_name=current_user.full_name
    )
    dto = await service.to_dto(product, locale)
    if dto is None:
        raise NotFoundError("Категория товара не найдена")
    return dto


@router.patch("/{id}", response_model=ProductDTO, summary="Обновить товар")
async def update_product(
    id: UUID,
    body: ProductUpdateInput,
    service: ProductServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.PRODUCTS_MANAGE))],
    locale: Locale = Query(Locale.RU),
) -> ProductDTO:
    product = await service.update(
        id, body, actor_id=current_user.id, actor_name=current_user.full_name
    )
    dto = await service.to_dto(product, locale)
    if dto is None:
        raise NotFoundError("Категория товара не найдена")
    return dto


@router.delete(
    "/{id}", status_code=status.HTTP_204_NO_CONTENT, summary="Удалить товар (soft-delete)"
)
async def delete_product(
    id: UUID,
    service: ProductServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.PRODUCTS_MANAGE))],
) -> None:
    await service.remove(id, actor_id=current_user.id, actor_name=current_user.full_name)


@router.post("/{id}/duplicate", response_model=ProductDTO, summary="Дублировать товар")
async def duplicate_product(
    id: UUID,
    service: ProductServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.PRODUCTS_MANAGE))],
    locale: Locale = Query(Locale.RU),
) -> ProductDTO:
    product = await service.duplicate(
        id, actor_id=current_user.id, actor_name=current_user.full_name
    )
    dto = await service.to_dto(product, locale)
    if dto is None:
        raise NotFoundError("Категория товара не найдена")
    return dto


@router.patch(
    "/{product_id}/variants/{variant_id}/stock",
    response_model=ProductDTO,
    summary="Изменить остаток варианта",
)
async def adjust_variant_stock(
    product_id: UUID,
    variant_id: UUID,
    body: StockAdjustmentInput,
    service: ProductServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.PRODUCTS_MANAGE))],
    locale: Locale = Query(Locale.RU),
) -> ProductDTO:
    product = await service.adjust_variant_stock(
        product_id,
        variant_id,
        body.new_stock,
        actor_id=current_user.id,
        actor_name=current_user.full_name,
    )
    dto = await service.to_dto(product, locale)
    if dto is None:
        raise NotFoundError("Категория товара не найдена")
    return dto
