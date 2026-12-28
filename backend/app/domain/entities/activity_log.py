"""
Зеркало `ActivityLog.ts`.

Это и есть AuditLog проекта (требование 7: кто изменил / что изменил /
старое значение / новое значение / время изменения) — мы НЕ создаём
отдельную параллельную модель AuditLog, чтобы не дублировать сущность:
`employee_id` + `employee_name` = кто, `field`/`old_value`/`new_value` = что
изменилось, `created_at` (из BaseEntity) = когда. Запись неизменяема —
у ActivityLog нет смысла в `update`, поэтому `updated_at` де-факто всегда
равен `created_at` (контролируется на уровне репозитория в Фазе E).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from app.domain.entities.shared import BaseEntity
from app.domain.enums import ActivityAction, ActivityEntityType


@dataclass(kw_only=True)
class ActivityLog(BaseEntity):
    entity_type: ActivityEntityType
    entity_id: uuid.UUID
    entity_label: str  # человекочитаемое название сущности на момент действия
    action: ActivityAction
    field: str | None = None  # напр. "price", если action == UPDATE
    old_value: str | None = None
    new_value: str | None = None
    employee_id: uuid.UUID
    employee_name: str
