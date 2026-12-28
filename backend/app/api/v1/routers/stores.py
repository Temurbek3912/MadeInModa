"""
Stores router — тонкий HTTP-слой над StoreService.

GET /api/v1/stores* — публичный (магазин-локатор).
POST/PATCH/DELETE — требуют STORES_MANAGE (23.09.2026, по прямому запросу
владельца — раньше этого раздела не было вообще, см. докстринг
StoreService.py).
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.deps import CurrentUser, StoreServiceDep, require_permission
from app.core.exceptions import NotFoundError
from app.domain.enums import Locale, Permission
from app.schemas.store import StoreCreateInput, StoreDTO, StoreFullDTO, StoreUpdateInput

router = APIRouter(prefix="/stores", tags=["stores"])


@router.get("", response_model=list[StoreDTO], summary="Список магазинов")
async def list_stores(
    service: StoreServiceDep, locale: Locale = Query(Locale.RU)
) -> list[StoreDTO]:
    return await service.list_stores(locale)


@router.get(
    "/full",
    response_model=list[StoreFullDTO],
    summary="Список магазинов со всеми переводами сразу (переключение локали / админ-форма)",
)
async def list_stores_full(service: StoreServiceDep) -> list[StoreFullDTO]:
    return await service.list_stores_full()


@router.get("/{id}", response_model=StoreDTO, summary="Магазин по id")
async def get_store(
    id: UUID, service: StoreServiceDep, locale: Locale = Query(Locale.RU)
) -> StoreDTO:
    store = await service.get_by_id(id, locale)
    if store is None:
        raise NotFoundError(f"Магазин {id} не найден")
    return store


@router.get("/{id}/full", response_model=StoreFullDTO, summary="Магазин со всеми переводами сразу")
async def get_store_full(id: UUID, service: StoreServiceDep) -> StoreFullDTO:
    store = await service.get_by_id_full(id)
    if store is None:
        raise NotFoundError(f"Магазин {id} не найден")
    return store


@router.post(
    "",
    response_model=StoreFullDTO,
    status_code=status.HTTP_201_CREATED,
    summary="Создать магазин",
)
async def create_store(
    body: StoreCreateInput,
    service: StoreServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.STORES_MANAGE))],
) -> StoreFullDTO:
    return await service.create(body, actor_id=current_user.id, actor_name=current_user.full_name)


@router.patch("/{id}", response_model=StoreFullDTO, summary="Обновить магазин")
async def update_store(
    id: UUID,
    body: StoreUpdateInput,
    service: StoreServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.STORES_MANAGE))],
) -> StoreFullDTO:
    return await service.update(
        id, body, actor_id=current_user.id, actor_name=current_user.full_name
    )


@router.delete(
    "/{id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Удалить магазин (soft-delete, нельзя если есть привязанные сотрудники)",
)
async def delete_store(
    id: UUID,
    service: StoreServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.STORES_MANAGE))],
) -> None:
    await service.remove(id, actor_id=current_user.id, actor_name=current_user.full_name)
