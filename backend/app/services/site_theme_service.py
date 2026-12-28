"""
Зеркало `SiteThemeService.ts`.

2026-08-11, фаза "сезоны" (п.B1 плана). Единственное место, где определены
календарные границы сезона — `calculate_calendar_season()` ниже; всё
остальное (роутер, фронт) обращается только к уже вычисленному
`active_season` в ответе, а не пересчитывает даты самостоятельно.

`_resolve_active_season`: `settings.season_override or calculate_calendar_season(...)` —
`Season.ALL` ("дефолтное оформление", см. schemas/site_theme.py) — валидное
непустое значение StrEnum, `or` работает как ожидается (не путать с тем, что
`None` — единственный случай, когда должен сработать fallback на авто-расчёт).

Phase C (праздники): `_resolve_active_holiday` использует
`holiday_service.resolve_active_holiday()` — та же функция, что и
HolidayService, здесь она вызывается напрямую с уже готовым списком
праздников (holiday_repository — конструкторская зависимость), а не через
HolidayService целиком, чтобы не тянуть его только ради чтения.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from app.domain.entities.holiday import Holiday
from app.domain.entities.site_theme import SiteThemeSettings
from app.domain.enums import ActivityAction, ActivityEntityType, Season
from app.repositories.interfaces.holiday_repository import IHolidayRepository
from app.repositories.interfaces.site_theme_repository import ISiteThemeRepository
from app.schemas.mappers.site_theme_mapper import to_site_theme_dto
from app.schemas.site_theme import (
    SiteThemeDTO,
    SiteThemeHolidayUpdateInput,
    SiteThemeMusicUpdateInput,
    SiteThemeUpdateInput,
)
from app.services.activity_log_service import ActivityLogService
from app.services.holiday_service import resolve_active_holiday


def calculate_calendar_season(now: datetime) -> Season:
    """
    Северное полушарие (Фергана, Узбекистан) — МЕТЕОРОЛОГИЧЕСКИЕ границы
    сезона (целый календарный месяц целиком к одному сезону), а не
    астрономические (даты равноденствий/солнцестояний плавают год от года
    на день-два — усложнение без практической пользы для темы оформления
    сайта): зима — дек/янв/фев, весна — мар/апр/май, лето — июн/июл/авг,
    осень — сен/окт/ноя.
    """
    month = now.month
    if month in (12, 1, 2):
        return Season.WINTER
    if month in (3, 4, 5):
        return Season.SPRING
    if month in (6, 7, 8):
        return Season.SUMMER
    return Season.AUTUMN


def _season_label(season: Season | None) -> str:
    return season.value if season is not None else "auto"


class SiteThemeService:
    def __init__(
        self,
        repository: ISiteThemeRepository,
        holiday_repository: IHolidayRepository,
        activity_log: ActivityLogService,
    ) -> None:
        self._repository = repository
        self._holidays = holiday_repository
        self._activity_log = activity_log

    async def get_current(self) -> SiteThemeDTO:
        settings = await self._repository.get()
        active_holiday = await self._resolve_active_holiday(settings)
        return to_site_theme_dto(settings, self._resolve_active_season(settings), active_holiday)

    async def set_season_override(
        self, input: SiteThemeUpdateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> SiteThemeDTO:
        before = await self._repository.get()
        settings = await self._repository.set_season_override(input.season_override)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.SITE_THEME,
            entity_id=settings.id,
            entity_label="Оформление сайта — сезон",
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
            field="season_override",
            old_value=_season_label(before.season_override),
            new_value=_season_label(settings.season_override),
        )
        active_holiday = await self._resolve_active_holiday(settings)
        return to_site_theme_dto(settings, self._resolve_active_season(settings), active_holiday)

    async def set_holiday_override(
        self, input: SiteThemeHolidayUpdateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> SiteThemeDTO:
        before = await self._repository.get()
        settings = await self._repository.set_holiday_override(input.holiday_override)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.SITE_THEME,
            entity_id=settings.id,
            entity_label="Оформление сайта — праздник",
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
            field="holiday_override",
            old_value=str(before.holiday_override) if before.holiday_override else "auto",
            new_value=str(settings.holiday_override) if settings.holiday_override else "auto",
        )
        active_holiday = await self._resolve_active_holiday(settings)
        return to_site_theme_dto(settings, self._resolve_active_season(settings), active_holiday)

    async def set_season_music_url(
        self, input: SiteThemeMusicUpdateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> SiteThemeDTO:
        settings = await self._repository.set_season_music_url(input.season, input.url)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.SITE_THEME,
            entity_id=settings.id,
            entity_label=f"Оформление сайта — музыка ({input.season.value})",
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
            field=f"music_url_{input.season.value}",
            new_value=input.url or "убрана",
        )
        active_holiday = await self._resolve_active_holiday(settings)
        return to_site_theme_dto(settings, self._resolve_active_season(settings), active_holiday)

    def _resolve_active_season(self, settings: SiteThemeSettings) -> Season:
        return settings.season_override or calculate_calendar_season(datetime.now(UTC))

    async def _resolve_active_holiday(self, settings: SiteThemeSettings) -> Holiday | None:
        holidays = await self._holidays.find_all()
        today = datetime.now(UTC).date()
        return resolve_active_holiday(holidays, settings.holiday_override, today)
