"""Зеркало `IActivityLogRepository.ts`."""

import uuid
from datetime import datetime

from app.domain.enums import ActivityAction, ActivityEntityType
from app.schemas.base import CamelModel


class ActivityLogCreateInput(CamelModel):
    entity_type: ActivityEntityType
    entity_id: uuid.UUID
    entity_label: str
    action: ActivityAction
    field: str | None = None
    old_value: str | None = None
    new_value: str | None = None
    employee_id: uuid.UUID
    employee_name: str


class ActivityLogDTO(CamelModel):
    id: uuid.UUID
    entity_type: ActivityEntityType
    entity_id: uuid.UUID
    entity_label: str
    action: ActivityAction
    field: str | None = None
    old_value: str | None = None
    new_value: str | None = None
    employee_id: uuid.UUID
    employee_name: str
    created_at: datetime
    updated_at: datetime
