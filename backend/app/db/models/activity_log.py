"""
ORM-модель журнала действий. Зеркало `ActivityLog.ts` — и одновременно
полноценный AuditLog проекта (требование 7): кто (employee_id/employee_name),
что (entity_type/entity_id/action/field), старое/новое значение, когда
(created_at, UTC). См. подробное объяснение в app/domain/entities/activity_log.py.

`entity_id` НЕ имеет foreign key: одна и та же колонка ссылается на разные
таблицы в зависимости от `entity_type` (полиморфная ссылка) — стандартный
паттерн для audit-логов, FK здесь физически невозможен.

Лог неизменяем: репозиторий (Фаза E) предоставляет только `create`/`list`,
без `update`/`delete` — поэтому ни SoftDeleteMixin, ни `onupdate` на
`updated_at` ему не нужны по смыслу (хотя TimestampMixin их формально даёт).
"""

from __future__ import annotations

import uuid

from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.mixins import TimestampMixin, UUIDPrimaryKeyMixin
from app.db.sa_enums import ActivityActionType, ActivityEntityTypeType
from app.domain.enums import ActivityAction, ActivityEntityType


class ActivityLog(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "activity_logs"

    entity_type: Mapped[ActivityEntityType] = mapped_column(
        ActivityEntityTypeType, nullable=False, index=True
    )
    entity_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), nullable=False, index=True)
    entity_label: Mapped[str] = mapped_column(String(500), nullable=False)
    action: Mapped[ActivityAction] = mapped_column(ActivityActionType, nullable=False, index=True)
    field: Mapped[str | None] = mapped_column(String(100), nullable=True)
    old_value: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    new_value: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    employee_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("employees.id"), nullable=False, index=True
    )
    employee_name: Mapped[str] = mapped_column(String(255), nullable=False)
