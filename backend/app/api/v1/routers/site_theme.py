"""
Site theme router — тонкий HTTP-слой над SiteThemeService.

GET /api/v1/site-theme — публичный (витрина: декор/сезонная подборка
читают активный сезон без авторизации на каждой странице).
PATCH /api/v1/site-theme — требует SETTINGS_MANAGE.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.deps import CurrentUser, SiteThemeServiceDep, require_permission
from app.domain.enums import Permission
from app.schemas.site_theme import (
    SiteThemeDTO,
    SiteThemeHolidayUpdateInput,
    SiteThemeMusicUpdateInput,
    SiteThemeUpdateInput,
)

router = APIRouter(prefix="/site-theme", tags=["site-theme"])


@router.get("", response_model=SiteThemeDTO, summary="Текущее оформление сайта (публичный)")
async def get_site_theme(service: SiteThemeServiceDep) -> SiteThemeDTO:
    return await service.get_current()


@router.patch("", response_model=SiteThemeDTO, summary="Изменить режим сезона сайта")
async def update_site_theme(
    body: SiteThemeUpdateInput,
    service: SiteThemeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.SETTINGS_MANAGE))],
) -> SiteThemeDTO:
    return await service.set_season_override(
        body, actor_id=current_user.id, actor_name=current_user.full_name
    )


@router.patch("/holiday", response_model=SiteThemeDTO, summary="Изменить режим праздника сайта")
async def update_site_theme_holiday(
    body: SiteThemeHolidayUpdateInput,
    service: SiteThemeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.SETTINGS_MANAGE))],
) -> SiteThemeDTO:
    return await service.set_holiday_override(
        body, actor_id=current_user.id, actor_name=current_user.full_name
    )


@router.patch("/music", response_model=SiteThemeDTO, summary="Задать трек для сезона")
async def update_site_theme_music(
    body: SiteThemeMusicUpdateInput,
    service: SiteThemeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.SETTINGS_MANAGE))],
) -> SiteThemeDTO:
    return await service.set_season_music_url(
        body, actor_id=current_user.id, actor_name=current_user.full_name
    )
