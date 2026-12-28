"""
Зеркало `ActivityLogService.ts`, с одним сознательным отступлением.

TS-версия чистит старые записи (`purgeOlderThan`) при КАЖДОМ вызове `recent()`
— простая стратегия для localStorage без отдельного воркера, и автор TS-кода
сам пометил это комментарием "После backend это станет scheduled job".
Здесь это и сделано: `purge_older_than()` остаётся доступным методом
репозитория, но вызывается не из `recent()` (DELETE на каждый GET-запрос
списка — лишняя нагрузка на БД), а предназначен для периодической задачи
(планируется в Фазе G/H — APScheduler/cron, ещё не подключена).
"""

import uuid

from app.domain.entities.activity_log import ActivityLog
from app.domain.enums import ActivityAction, ActivityEntityType
from app.repositories.interfaces.activity_log_repository import IActivityLogRepository
from app.schemas.activity_log import ActivityLogCreateInput

RETENTION_DAYS = 90


class ActivityLogService:
    def __init__(self, repository: IActivityLogRepository) -> None:
        self._repository = repository

    async def recent(self, limit: int = 50) -> list[ActivityLog]:
        return await self._repository.find_recent(limit)

    async def record(self, input: ActivityLogCreateInput) -> ActivityLog:
        return await self._repository.record(input)

    async def record_change(
        self,
        *,
        entity_type: ActivityEntityType,
        entity_id: uuid.UUID,
        entity_label: str,
        action: ActivityAction,
        employee_id: uuid.UUID,
        employee_name: str,
        field: str | None = None,
        old_value: str | None = None,
        new_value: str | None = None,
    ) -> ActivityLog:
        """
        Удобная обёртка вокруг `record()` с именованными аргументами — её
        вызывают остальные сервисы (ProductService, CategoryService, ...)
        сразу после успешной мутации, не строя `ActivityLogCreateInput`
        вручную в каждом месте.
        """
        return await self.record(
            ActivityLogCreateInput(
                entity_type=entity_type,
                entity_id=entity_id,
                entity_label=entity_label,
                action=action,
                field=field,
                old_value=old_value,
                new_value=new_value,
                employee_id=employee_id,
                employee_name=employee_name,
            )
        )
