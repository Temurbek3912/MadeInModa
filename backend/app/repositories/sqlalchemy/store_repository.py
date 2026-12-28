"""
Реализация `IStoreRepository` на SQLAlchemy 2.0 (async).

23.09.2026: до этой правки было read-only — во фронтенде `IStoreRepository.ts`
не имел create/update/delete, потому что не было соответствующей
админ-панели вообще. По прямому запросу владельца ("сделай так чтобы
информацию о магазинах можно было менять, добавлять новые, удалять
старые") — полноценный CRUD, по образцу `category_repository.py`.

`delete()` поднимает `ConflictError`, если на магазин ещё ссылаются
активные сотрудники (`Employee.store_id`) — тот же принцип защиты, что и
у категорий с товарами: FK там `ON DELETE NO ACTION` (по умолчанию), но
поскольку удаление в этом проекте всегда soft-delete (SoftDeleteMixin),
сама база данных эту ситуацию не поймает (строка физически никуда не
девается) — проверка нужна на уровне приложения, иначе можно молча
оставить сотрудников привязанными к скрытому магазину.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.db.models.employee import Employee as EmployeeORM
from app.db.models.store import Store as StoreORM
from app.db.models.store import StoreTranslation as StoreTranslationORM
from app.domain.entities.shared import Translation
from app.domain.entities.store import Store, StoreTranslationFields
from app.schemas.store import StoreCreateInput, StoreUpdateInput


def _orm_to_domain(orm: StoreORM) -> Store:
    return Store(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        lat=orm.lat,
        lng=orm.lng,
        phone=orm.phone,
        contact_person=orm.contact_person,
        is_active=orm.is_active,
        translations=[
            Translation(
                locale=t.locale,
                fields=StoreTranslationFields(
                    name=t.name, address=t.address, city=t.city, hours=t.hours
                ),
            )
            for t in orm.translations
        ],
    )


class SQLAlchemyStoreRepository:
    """Реализует протокол `IStoreRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_all(self) -> list[Store]:
        result = await self._session.execute(
            select(StoreORM).where(StoreORM.deleted_at.is_(None)).order_by(StoreORM.created_at)
        )
        return [_orm_to_domain(row) for row in result.scalars().all()]

    async def find_by_id(self, id: uuid.UUID) -> Store | None:
        orm = await self._get_active_orm(id)
        return _orm_to_domain(orm) if orm else None

    async def create(self, input: StoreCreateInput) -> Store:
        orm = StoreORM(
            lat=input.lat,
            lng=input.lng,
            phone=input.phone,
            contact_person=input.contact_person,
            is_active=input.is_active,
            translations=[
                StoreTranslationORM(
                    locale=t.locale,
                    name=t.fields.name,
                    address=t.fields.address,
                    city=t.fields.city,
                    hours=t.fields.hours,
                )
                for t in input.translations
            ],
        )
        self._session.add(orm)
        await self._session.commit()

        created = await self.find_by_id(orm.id)
        assert created is not None  # noqa: S101 — только что создали в этой же транзакции
        return created

    async def update(self, id: uuid.UUID, input: StoreUpdateInput) -> Store:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise NotFoundError(f"Магазин {id} не найден")

        if input.translations is not None:
            orm.translations = [
                StoreTranslationORM(
                    locale=t.locale,
                    name=t.fields.name,
                    address=t.fields.address,
                    city=t.fields.city,
                    hours=t.fields.hours,
                )
                for t in input.translations
            ]
        if input.lat is not None:
            orm.lat = input.lat
        if input.lng is not None:
            orm.lng = input.lng
        if input.phone is not None:
            orm.phone = input.phone
        if input.contact_person is not None:
            orm.contact_person = input.contact_person
        if input.is_active is not None:
            orm.is_active = input.is_active

        await self._session.commit()

        updated = await self.find_by_id(id)
        assert updated is not None  # noqa: S101
        return updated

    async def delete(self, id: uuid.UUID) -> None:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise NotFoundError(f"Магазин {id} не найден")

        count_result = await self._session.execute(
            select(func.count(EmployeeORM.id)).where(
                EmployeeORM.store_id == id, EmployeeORM.deleted_at.is_(None)
            )
        )
        employee_count = count_result.scalar_one()
        if employee_count > 0:
            raise ConflictError(
                f"Нельзя удалить — к магазину привязано сотрудников: {employee_count}. "
                "Сначала переназначьте их на другой магазин."
            )

        orm.deleted_at = datetime.now(UTC)
        await self._session.commit()

    async def _get_active_orm(self, id: uuid.UUID) -> StoreORM | None:
        result = await self._session.execute(
            select(StoreORM).where(StoreORM.id == id, StoreORM.deleted_at.is_(None))
        )
        return result.scalar_one_or_none()
