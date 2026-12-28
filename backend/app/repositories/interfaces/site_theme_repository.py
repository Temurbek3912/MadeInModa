"""Зеркало `ISiteThemeRepository.ts`."""

from typing import Protocol
from uuid import UUID

from app.domain.entities.site_theme import SiteThemeSettings
from app.domain.enums import Season


class ISiteThemeRepository(Protocol):
    async def get(self) -> SiteThemeSettings:
        """
        Синглтон — всегда возвращает ровно одну строку (создана миграцией,
        см. `db/models/site_theme.py::SITE_THEME_SETTINGS_ID`). В отличие
        от других репозиториев в проекте, здесь нет `find_by_id`/`create` —
        строка ровно одна и всегда существует, `None` в норме не бывает.
        """
        ...

    async def set_season_override(self, season: Season | None) -> SiteThemeSettings:
        """`None` — сброс в режим "авто"."""
        ...

    async def set_holiday_override(self, holiday_id: UUID | None) -> SiteThemeSettings:
        """`None` — сброс в режим "авто" (определение праздника по датам)."""
        ...

    async def set_season_music_url(self, season: Season, url: str | None) -> SiteThemeSettings:
        """Phase D. `season` никогда не `Season.ALL` — см. SiteThemeMusicUpdateInput."""
        ...
