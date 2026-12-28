"""
Activity log router — "История изменений".

Единственный роутер без `require_permission`: подтверждено
`AdminSidebar.tsx` — пункт `history` не имеет поля `permission` в конфиге
меню, а логика фильтрации там явно гласит "если у пункта меню нет
permission — показывать всем" (`if (!item.permission) return true`).
Значит журнал изменений доступен любому УСПЕШНО ВОШЕДШЕМУ сотруднику
(включая владельца), без дополнительного гранулярного права — здесь это
выражено как `CurrentUserDep` без обёртки `require_permission`.
"""

from fastapi import APIRouter, Query

from app.core.deps import ActivityLogServiceDep, CurrentUserDep
from app.schemas.activity_log import ActivityLogDTO

router = APIRouter(prefix="/activity-log", tags=["activity-log"])


@router.get("", response_model=list[ActivityLogDTO], summary="Журнал изменений (последние N)")
async def list_activity_log(
    service: ActivityLogServiceDep,
    current_user: CurrentUserDep,
    limit: int = Query(50, ge=1, le=200),
) -> list[ActivityLogDTO]:
    entries = await service.recent(limit)
    return [ActivityLogDTO.model_validate(e) for e in entries]
