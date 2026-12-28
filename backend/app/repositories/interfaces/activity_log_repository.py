"""Зеркало `IActivityLogRepository.ts`."""

from typing import Protocol

from app.domain.entities.activity_log import ActivityLog
from app.schemas.activity_log import ActivityLogCreateInput


class IActivityLogRepository(Protocol):
    async def find_recent(self, limit: int = 50) -> list[ActivityLog]: ...

    async def record(self, input: ActivityLogCreateInput) -> ActivityLog: ...

    async def purge_older_than(self, days: int) -> int:
        """Удаляет записи старше N дней, возвращает количество удалённых строк."""
        ...
