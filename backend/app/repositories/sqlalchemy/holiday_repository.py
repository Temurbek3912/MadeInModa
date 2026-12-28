"""
Реализация `IHolidayRepository` на SQLAlchemy 2.0 (async).

25.10.2026: создания и удаления нет — набор праздников зафиксирован (их
создаёт миграция, владелец может только менять; см. routers/holidays.py).
"""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.db.models.holiday import Holiday as HolidayORM
from app.domain.entities.holiday import Holiday
from app.schemas.holiday import HolidayUpdateInput


def _to_domain(orm: HolidayORM) -> Holiday:
    return Holiday(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        key=orm.key,
        name=orm.name,
        start_month=orm.start_month,
        start_day=orm.start_day,
        end_month=orm.end_month,
        end_day=orm.end_day,
        is_active=orm.is_active,
        music_url=orm.music_url,
    )


class SQLAlchemyHolidayRepository:
    """Реализует протокол `IHolidayRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_all(self) -> list[Holiday]:
        result = await self._session.execute(
            select(HolidayORM).order_by(HolidayORM.start_month, HolidayORM.start_day)
        )
        return [_to_domain(row) for row in result.scalars().all()]

    async def find_active(self) -> list[Holiday]:
        result = await self._session.execute(
            select(HolidayORM)
            .where(HolidayORM.is_active.is_(True))
            .order_by(HolidayORM.start_month, HolidayORM.start_day)
        )
        return [_to_domain(row) for row in result.scalars().all()]

    async def find_by_id(self, id: uuid.UUID) -> Holiday | None:
        orm = await self._session.get(HolidayORM, id)
        return _to_domain(orm) if orm else None

    async def update(self, id: uuid.UUID, input: HolidayUpdateInput) -> Holiday:
        orm = await self._session.get(HolidayORM, id)
        if orm is None:
            raise NotFoundError(f"Праздник {id} не найден")
        orm.name = input.name
        orm.start_month = input.start_month
        orm.start_day = input.start_day
        orm.end_month = input.end_month
        orm.end_day = input.end_day
        orm.is_active = input.is_active
        orm.music_url = input.music_url
        await self._session.commit()
        await self._session.refresh(orm)
        return _to_domain(orm)
