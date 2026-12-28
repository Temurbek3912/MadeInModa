"""
Holidays router — тонкий HTTP-слой над HolidayService.

Список праздников и их даты — управленческий ресурс (SETTINGS_MANAGE), не
витрина. То, что реально нужно публично — "какой праздник активен сейчас" —
уже отдаётся из `GET /site-theme` (SiteThemeService, см. site_theme.py),
отдельного публичного листинга праздников не требуется.

25.10.2026 — по прямому требованию владельца набор праздников ЗАФИКСИРОВАН:
их нельзя ни добавить, ни удалить, только менять (название, даты, включён/
выключен, музыка). Поэтому здесь нет `POST /holidays` и `DELETE /holidays/{id}`
(FastAPI на такие методы сам отвечает 405). За каждым праздником на сайте
закреплён свой набор оформления (ёлка, олени и т.д., см. frontend
`lib/decor/kits.ts`) — праздник без набора оформления был бы пустой оболочкой.
Стандартные 9 праздников создаёт миграция; если на какой-то базе один из них
когда-то удалили, миграция `a1b2c3d4e5f6` его возвращает.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.deps import CurrentUser, HolidayServiceDep, require_permission
from app.domain.enums import Permission
from app.schemas.holiday import HolidayDTO, HolidayUpdateInput

router = APIRouter(prefix="/holidays", tags=["holidays"])

_ManageAuth = Annotated[CurrentUser, Depends(require_permission(Permission.SETTINGS_MANAGE))]


@router.get("", response_model=list[HolidayDTO], summary="Список всех праздников")
async def list_holidays(service: HolidayServiceDep, current_user: _ManageAuth) -> list[HolidayDTO]:
    return await service.list_all()


@router.patch("/{id}", response_model=HolidayDTO, summary="Изменить праздник")
async def update_holiday(
    id: UUID, body: HolidayUpdateInput, service: HolidayServiceDep, current_user: _ManageAuth
) -> HolidayDTO:
    return await service.update(
        id, body, actor_id=current_user.id, actor_name=current_user.full_name
    )
