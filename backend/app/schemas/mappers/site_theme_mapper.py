"""Зеркало `siteThemeMapper.ts`."""

from app.domain.entities.holiday import Holiday
from app.domain.entities.site_theme import SiteThemeSettings
from app.domain.enums import Season
from app.schemas.holiday import HolidayDTO
from app.schemas.mappers.holiday_mapper import to_holiday_dto
from app.schemas.site_theme import SiteThemeDTO


def _season_mode(override: Season | None) -> str:
    if override is None:
        return "auto"
    if override is Season.ALL:
        return "default"
    return "manual"


def _resolve_music_url(
    settings: SiteThemeSettings, active_season: Season, active_holiday: Holiday | None
) -> str | None:
    """
    2026-08-11, Phase D: праздник побеждает, если у него есть свой трек —
    тот же приоритет, что и у декора (см. докстринг active_holiday в
    schemas/site_theme.py). Если у активного праздника трека ещё нет
    (владелец пока добавил только сезонные) — не молчим совсем, а
    откатываемся на трек сезона, а не оставляем кнопку неактивной просто
    потому, что для ЭТОГО конкретного праздника ничего не загружено.
    """
    if active_holiday is not None and active_holiday.music_url:
        return active_holiday.music_url
    if active_season is Season.ALL:
        return None
    return {
        Season.SPRING: settings.music_url_spring,
        Season.SUMMER: settings.music_url_summer,
        Season.AUTUMN: settings.music_url_autumn,
        Season.WINTER: settings.music_url_winter,
    }[active_season]


def to_site_theme_dto(
    settings: SiteThemeSettings, active_season: Season, active_holiday: Holiday | None
) -> SiteThemeDTO:
    active_holiday_dto: HolidayDTO | None = (
        to_holiday_dto(active_holiday) if active_holiday else None
    )
    return SiteThemeDTO(
        id=settings.id,
        season_mode=_season_mode(settings.season_override),
        active_season=active_season,
        season_override=settings.season_override,
        holiday_mode="manual" if settings.holiday_override is not None else "auto",
        active_holiday=active_holiday_dto,
        holiday_override=settings.holiday_override,
        music_url=_resolve_music_url(settings, active_season, active_holiday),
        music_url_spring=settings.music_url_spring,
        music_url_summer=settings.music_url_summer,
        music_url_autumn=settings.music_url_autumn,
        music_url_winter=settings.music_url_winter,
    )
