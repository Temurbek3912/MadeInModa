"""
Реализация `ISiteThemeRepository` на SQLAlchemy 2.0 (async).

Синглтон-таблица (см. докстринг `db/models/site_theme.py`) — вместо
отдельной key-value таблицы настроек (что было бы избыточно ради одного
поля на сегодня) здесь одна строка с фиксированным id. Если строку
почему-то не найдёт (миграция не накатилась / БД руками почищена) —
`get()` явно поднимает `RuntimeError`, а не тихо создаёт новую: тихое
создание замаскировало бы реальную проблему с миграциями.
"""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.site_theme import SITE_THEME_SETTINGS_ID
from app.db.models.site_theme import SiteThemeSettings as SiteThemeSettingsORM
from app.domain.entities.site_theme import SiteThemeSettings
from app.domain.enums import Season


def _to_domain(orm: SiteThemeSettingsORM) -> SiteThemeSettings:
    return SiteThemeSettings(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        season_override=orm.season_override,
        holiday_override=orm.holiday_override,
        music_url_spring=orm.music_url_spring,
        music_url_summer=orm.music_url_summer,
        music_url_autumn=orm.music_url_autumn,
        music_url_winter=orm.music_url_winter,
    )


class SQLAlchemySiteThemeRepository:
    """Реализует протокол `ISiteThemeRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get(self) -> SiteThemeSettings:
        orm = await self._session.get(SiteThemeSettingsORM, SITE_THEME_SETTINGS_ID)
        if orm is None:
            raise RuntimeError(
                "site_theme_settings: строка-синглтон не найдена — миграция "
                "cccc7f0a91de не накатилась или строку удалили руками"
            )
        return _to_domain(orm)

    async def set_season_override(self, season: Season | None) -> SiteThemeSettings:
        orm = await self._get_singleton_for_update()
        orm.season_override = season
        await self._session.commit()
        await self._session.refresh(orm)
        return _to_domain(orm)

    async def set_holiday_override(self, holiday_id: UUID | None) -> SiteThemeSettings:
        orm = await self._get_singleton_for_update()
        orm.holiday_override = holiday_id
        await self._session.commit()
        await self._session.refresh(orm)
        return _to_domain(orm)

    async def set_season_music_url(self, season: Season, url: str | None) -> SiteThemeSettings:
        """`season` не `Season.ALL` (проверяется схемой, см. SiteThemeMusicUpdateInput)."""
        orm = await self._get_singleton_for_update()
        setattr(orm, f"music_url_{season.value}", url)
        await self._session.commit()
        await self._session.refresh(orm)
        return _to_domain(orm)

    async def _get_singleton_for_update(self) -> SiteThemeSettingsORM:
        result = await self._session.execute(
            select(SiteThemeSettingsORM).where(SiteThemeSettingsORM.id == SITE_THEME_SETTINGS_ID)
        )
        return result.scalar_one()
