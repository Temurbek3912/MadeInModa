"""
Categories router — тонкий HTTP-слой над CategoryService.

GET /api/v1/categories — публичный (витрина).
POST/PATCH/DELETE — требуют CATEGORIES_MANAGE.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.deps import (
    CategoryServiceDep,
    CategoryServiceReadonlyDep,
    CurrentUser,
    require_permission,
)
from app.core.exceptions import NotFoundError
from app.domain.enums import Locale, Permission
from app.schemas.category import (
    CategoryCreateInput,
    CategoryDTO,
    CategoryFullDTO,
    CategoryUpdateInput,
)
from app.schemas.mappers.category_mapper import to_category_dto, to_category_full_dto

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryDTO], summary="Список категорий (публичный)")
async def list_categories(
    service: CategoryServiceReadonlyDep,
    locale: Locale = Query(Locale.RU),
) -> list[CategoryDTO]:
    return await service.list_public(locale)


@router.get(
    "/full",
    response_model=list[CategoryFullDTO],
    summary="Список категорий со всеми переводами сразу (для findAll()/статической генерации)",
)
async def list_categories_full(service: CategoryServiceDep) -> list[CategoryFullDTO]:
    """
    Публичный (без RBAC) — см. докстринг `GET /products/full`: используется
    И админ-формой, И публичной статической генерацией страниц на
    фронтенде (`generateStaticParams`, без залогиненного пользователя).
    Категории/их переводы и так не приватный контент.
    """
    categories = await service.list_all_for_admin()
    return [to_category_full_dto(c) for c in categories]


@router.get(
    "/by-slug/{slug}/full",
    response_model=CategoryFullDTO,
    summary="Категория по slug со всеми переводами (для findBySlug() на фронтенде)",
)
async def get_category_full_by_slug(slug: str, service: CategoryServiceDep) -> CategoryFullDTO:
    category = await service.get_by_slug(slug)
    if category is None:
        raise NotFoundError("Категория не найдена")
    return to_category_full_dto(category)


@router.get(
    "/{id}/full",
    response_model=CategoryFullDTO,
    summary="Категория со всеми переводами сразу (для формы редактирования)",
)
async def get_category_full(id: UUID, service: CategoryServiceDep) -> CategoryFullDTO:
    category = await service.get_by_id(id)
    if category is None:
        raise NotFoundError("Категория не найдена")
    return to_category_full_dto(category)


@router.post(
    "",
    response_model=CategoryDTO,
    status_code=status.HTTP_201_CREATED,
    summary="Создать категорию",
)
async def create_category(
    body: CategoryCreateInput,
    service: CategoryServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.CATEGORIES_MANAGE))],
    locale: Locale = Query(Locale.RU),
) -> CategoryDTO:
    category = await service.create(
        body, actor_id=current_user.id, actor_name=current_user.full_name
    )
    return to_category_dto(category, locale, product_count=0)


@router.patch("/{id}", response_model=CategoryDTO, summary="Обновить категорию")
async def update_category(
    id: UUID,
    body: CategoryUpdateInput,
    service: CategoryServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.CATEGORIES_MANAGE))],
    locale: Locale = Query(Locale.RU),
) -> CategoryDTO:
    category = await service.update(
        id, body, actor_id=current_user.id, actor_name=current_user.full_name
    )
    return to_category_dto(category, locale, product_count=0)


@router.delete(
    "/{id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Удалить категорию (soft-delete, нельзя если есть товары)",
)
async def delete_category(
    id: UUID,
    service: CategoryServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.CATEGORIES_MANAGE))],
) -> None:
    await service.remove(id, actor_id=current_user.id, actor_name=current_user.full_name)
