"""Зеркало `CategoryService.ts`. См. докстринг product_service.py про ActivityLog-дополнение."""

from __future__ import annotations

import uuid

from app.domain.entities.category import Category
from app.domain.enums import ActivityAction, ActivityEntityType, Locale, ProductStatus
from app.repositories.interfaces.category_repository import ICategoryRepository
from app.repositories.interfaces.product_repository import IProductRepository
from app.schemas.category import CategoryCreateInput, CategoryDTO, CategoryUpdateInput
from app.schemas.mappers.category_mapper import to_category_dto
from app.services.activity_log_service import ActivityLogService


class CategoryService:
    def __init__(
        self,
        category_repository: ICategoryRepository,
        product_repository: IProductRepository,
        activity_log: ActivityLogService,
    ) -> None:
        self._categories = category_repository
        self._products = product_repository
        self._activity_log = activity_log

    async def list_public(self, locale: Locale) -> list[CategoryDTO]:
        """
        БЫЛО: `find_all()` по товарам грузил всю таблицу целиком только ради
        подсчёта количества на категорию (волна 1, п.1.1 техаудита). СТАЛО:
        `count_by_category()` — один агрегирующий `GROUP BY` в SQL, без
        выгрузки самих товаров.
        """
        categories = await self._categories.find_all()
        counts = await self._products.count_by_category(status=ProductStatus.ACTIVE)
        return [to_category_dto(c, locale, counts.get(c.id, 0)) for c in categories]

    async def list_all_for_admin(self) -> list[Category]:
        return await self._categories.find_all()

    async def get_by_id(self, id: uuid.UUID) -> Category | None:
        return await self._categories.find_by_id(id)

    async def get_by_slug(self, slug: str) -> Category | None:
        """Интеграция frontend+backend: для findBySlug() — интерфейс не принимает locale."""
        return await self._categories.find_by_slug(slug)

    async def create(
        self, input: CategoryCreateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> Category:
        category = await self._categories.create(input)
        label = input.translations[0].fields.name if input.translations else category.slug
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.CATEGORY,
            entity_id=category.id,
            entity_label=label,
            action=ActivityAction.CREATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        return category

    async def update(
        self,
        id: uuid.UUID,
        input: CategoryUpdateInput,
        *,
        actor_id: uuid.UUID,
        actor_name: str,
    ) -> Category:
        updated = await self._categories.update(id, input)
        label = updated.translations[0].fields.name if updated.translations else updated.slug
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.CATEGORY,
            entity_id=id,
            entity_label=label,
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        return updated

    async def remove(self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str) -> None:
        """
        Защита "нельзя удалить категорию с товарами" реализована в самом
        репозитории (`ConflictError`) — см. докстринг
        `SQLAlchemyCategoryRepository.delete()`. Здесь только добавляется
        запись в ActivityLog при УСПЕШНОМ удалении; если репозиторий поднимет
        `ConflictError`, до записи лога дело не дойдёт — это и есть нужное
        поведение (нет события — нет лога).
        """
        category = await self._categories.find_by_id(id)
        await self._categories.delete(id)
        if category is not None:
            label = category.translations[0].fields.name if category.translations else category.slug
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.CATEGORY,
                entity_id=id,
                entity_label=label,
                action=ActivityAction.DELETE,
                employee_id=actor_id,
                employee_name=actor_name,
            )
