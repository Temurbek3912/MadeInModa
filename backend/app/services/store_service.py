"""Зеркало `StoreService.ts`.

23.09.2026: до этой правки был только чтение (список магазинов — публичный
магазин-локатор). По прямому запросу владельца — полноценный CRUD из
админки: добавлять/менять/удалять магазины. Публичные read-методы не
тронуты, мутации — новые, по образцу CategoryService.
"""

import uuid

from app.domain.entities.store import Store
from app.domain.enums import ActivityAction, ActivityEntityType, Locale
from app.repositories.interfaces.store_repository import IStoreRepository
from app.schemas.mappers.store_mapper import to_store_dto, to_store_full_dto
from app.schemas.store import StoreCreateInput, StoreDTO, StoreFullDTO, StoreUpdateInput
from app.services.activity_log_service import ActivityLogService


class StoreService:
    def __init__(
        self,
        store_repository: IStoreRepository,
        activity_log: ActivityLogService,
    ) -> None:
        self._stores = store_repository
        self._activity_log = activity_log

    async def list_stores(self, locale: Locale) -> list[StoreDTO]:
        stores = await self._stores.find_all()
        return [to_store_dto(s, locale) for s in stores]

    async def get_by_id(self, id: uuid.UUID, locale: Locale) -> StoreDTO | None:
        store = await self._stores.find_by_id(id)
        return to_store_dto(store, locale) if store else None

    async def list_stores_full(self) -> list[StoreFullDTO]:
        """Интеграция frontend+backend: все переводы сразу — см. GET /products/{id}/full.
        Переиспользуется и как список для админки (не нужен отдельный метод)."""
        stores = await self._stores.find_all()
        return [to_store_full_dto(s) for s in stores]

    async def get_by_id_full(self, id: uuid.UUID) -> StoreFullDTO | None:
        store = await self._stores.find_by_id(id)
        return to_store_full_dto(store) if store else None

    async def create(
        self, input: StoreCreateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> StoreFullDTO:
        store = await self._stores.create(input)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.STORE,
            entity_id=store.id,
            entity_label=self._label(store),
            action=ActivityAction.CREATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        return to_store_full_dto(store)

    async def update(
        self,
        id: uuid.UUID,
        input: StoreUpdateInput,
        *,
        actor_id: uuid.UUID,
        actor_name: str,
    ) -> StoreFullDTO:
        updated = await self._stores.update(id, input)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.STORE,
            entity_id=id,
            entity_label=self._label(updated),
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        return to_store_full_dto(updated)

    async def remove(self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str) -> None:
        """
        Защита "нельзя удалить магазин с привязанными сотрудниками" — в
        репозитории (`ConflictError`), см. докстринг
        `SQLAlchemyStoreRepository.delete()`. Тот же принцип, что и у
        `CategoryService.remove()` — лог пишется только при успехе.
        """
        store = await self._stores.find_by_id(id)
        await self._stores.delete(id)
        if store is not None:
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.STORE,
                entity_id=id,
                entity_label=self._label(store),
                action=ActivityAction.DELETE,
                employee_id=actor_id,
                employee_name=actor_name,
            )

    @staticmethod
    def _label(store: Store) -> str:
        ru = next((t.fields.name for t in store.translations if t.locale == "ru"), None)
        return ru or (store.translations[0].fields.name if store.translations else str(store.id))
