"""Реализация `IActivityLogRepository` на SQLAlchemy 2.0 (async)."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.activity_log import ActivityLog as ActivityLogORM
from app.domain.entities.activity_log import ActivityLog
from app.schemas.activity_log import ActivityLogCreateInput


def _orm_to_domain(orm: ActivityLogORM) -> ActivityLog:
    return ActivityLog(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        entity_type=orm.entity_type,
        entity_id=orm.entity_id,
        entity_label=orm.entity_label,
        action=orm.action,
        field=orm.field,
        old_value=orm.old_value,
        new_value=orm.new_value,
        employee_id=orm.employee_id,
        employee_name=orm.employee_name,
    )


class SQLAlchemyActivityLogRepository:
    """Реализует протокол `IActivityLogRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_recent(self, limit: int = 50) -> list[ActivityLog]:
        result = await self._session.execute(
            select(ActivityLogORM).order_by(ActivityLogORM.created_at.desc()).limit(limit)
        )
        return [_orm_to_domain(row) for row in result.scalars().all()]

    async def record(self, input: ActivityLogCreateInput) -> ActivityLog:
        orm = ActivityLogORM(
            entity_type=input.entity_type,
            entity_id=input.entity_id,
            entity_label=input.entity_label,
            action=input.action,
            field=input.field,
            old_value=input.old_value,
            new_value=input.new_value,
            employee_id=input.employee_id,
            employee_name=input.employee_name,
        )
        self._session.add(orm)
        await self._session.commit()
        await self._session.refresh(orm)
        return _orm_to_domain(orm)

    async def purge_older_than(self, days: int) -> int:
        cutoff = datetime.now(UTC) - timedelta(days=days)
        result = await self._session.execute(
            delete(ActivityLogORM).where(ActivityLogORM.created_at < cutoff)
        )
        await self._session.commit()
        # CursorResult (from DML) has .rowcount; mypy types it as Result[Any].
        return int(getattr(result, "rowcount", 0) or 0)
