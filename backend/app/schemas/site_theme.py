"""Зеркало `SiteThemeDTO`/`SiteThemeUpdateInput` (из ISiteThemeRepository.ts)."""

from __future__ import annotations

import uuid

from pydantic import model_validator

from app.domain.enums import Season
from app.schemas.base import CamelModel
from app.schemas.holiday import HolidayDTO


class SiteThemeDTO(CamelModel):
    id: uuid.UUID
    # 2026-08-11: три режима, не два —
    #   'auto'    — сезон вычислен из календарной даты;
    #   'default' — админ явно выбрал нейтральное оформление ("оригинал",
    #               подходящий для любого сезона — Season.ALL, ТО ЖЕ САМОЕ
    #               значение и смысл, что и у Product.season='all', никакого
    #               отдельного enum-значения заводить не пришлось);
    #   'manual'  — форсирован конкретный сезон (spring/summer/autumn/winter).
    season_mode: str
    # Реально показывается сейчас на витрине. В 'default' — Season.ALL (без
    # сезонного декора/подборки, обычный вид сайта). Отдельное поле, а не
    # "фронт сам вычисляет по season_mode", чтобы календарные границы (какой
    # месяц к какому сезону относится) были определены только в ОДНОМ месте
    # (site_theme_service.py), а не задублированы на фронте.
    active_season: Season
    # Совпадает с active_season, когда season_mode != 'auto'; иначе None.
    season_override: Season | None

    # 2026-08-11, Phase C — праздники. Отдельная пара режим/значение, не
    # переиспользуем season_mode/season_override: сезон и праздник
    # переключаются независимо друг от друга (можно быть в "авто" по сезону
    # и одновременно форсировать конкретный праздник вручную, и наоборот).
    # 'auto' — определяется по датам (см. HolidayService.resolve_active_holiday,
    # с запасом заранее — DEFAULT_LEAD_DAYS); 'manual' — форсирован вручную.
    holiday_mode: str
    # Праздник, активный ПРЯМО СЕЙЧАС (после применения запаса заранее и
    # режима авто/вручную) — полный объект, не только id, чтобы фронту не
    # нужно было отдельно запрашивать список праздников только ради имени
    # для декора/заголовка. `None`, если сейчас нет активного праздника
    # (обычное дело большую часть года). Когда задан — ПОДМЕНЯЕТ отображаемый
    # сезон целиком (Новый год ЕСТЬ зимнее оформление, см. докстринг
    # SiteThemeSettings.holiday_override), а не накладывается поверх него.
    active_holiday: HolidayDTO | None
    # id форсированного праздника, когда holiday_mode == 'manual'; иначе None.
    holiday_override: uuid.UUID | None

    # 2026-08-11, Phase D: "музыка сама меняется при смене сезона/праздника" —
    # фронту достаточно следить ЗА ЭТИМ одним полем, а не пересчитывать
    # самостоятельно "какой сейчас сезон/праздник → какой у него трек".
    # Приоритет: если есть активный праздник И у него задан свой music_url —
    # он побеждает (см. докстринг про "один общий образ" у active_holiday
    # выше); иначе — трек активного сезона. `None`, если ни то ни другое ещё
    # не заполнено (владелец пока не добавил ни одного трека) — кнопка
    # музыки на сайте в этом случае неактивна, см. MusicPlayer.tsx.
    music_url: str | None
    # 2026-08-11: сырые значения по КАЖДОМУ сезону (не только активному) —
    # нужны админке, чтобы показать/редактировать все 4 сразу, а не только
    # тот, что сейчас играет. `music_url` выше — вычисляемое поле для
    # витрины, эти — источник истины для формы в SettingsView.tsx.
    music_url_spring: str | None
    music_url_summer: str | None
    music_url_autumn: str | None
    music_url_winter: str | None


class SiteThemeUpdateInput(CamelModel):
    """
    `season_override=None` — режим "авто" (по календарю). `Season.ALL` —
    режим "дефолтное оформление" (нейтральное, без привязки к сезону —
    2026-08-11: раньше это значение было здесь запрещено валидатором из
    ошибочного предположения, что раз оно означает "товар без сезона" у
    Product.season, то для сайта оно бессмысленно — на самом деле смысл
    ТОТ ЖЕ САМЫЙ: "подходит для любого сезона", только не про товар, а про
    оформление сайта целиком). Конкретный сезон — форсировать его вручную.
    """

    season_override: Season | None = None


class SiteThemeHolidayUpdateInput(CamelModel):
    """
    Отдельная схема/эндпоинт (`PATCH /site-theme/holiday`), не общий с
    сезоном — 2026-08-11, Phase C: сезон и праздник переключаются НЕЗАВИСИМО
    (сохранить состояние другого при обновлении одного через один общий
    PATCH потребовало бы различать "поле не пришло в теле" от "поле пришло
    как null", что через `exclude_unset` решаемо, но два узких эндпоинта —
    прямолинейнее и однозначнее для клиента). `None` — сброс в режим "авто".
    """

    holiday_override: uuid.UUID | None = None


class SiteThemeMusicUpdateInput(CamelModel):
    """
    `PATCH /site-theme/music` — 2026-08-11, Phase D. Один сезон за раз (не
    все 4 сразу одним телом) — владелец добавляет треки по одному, по мере
    появления файлов, а не все разом. `url=None` — убрать трек (кнопка
    музыки станет неактивна для этого сезона). Праздничная музыка задаётся
    не здесь, а через `music_url` в форме самого праздника (HolidayUpdateInput) —
    у праздника и так есть своя форма редактирования, отдельный эндпоинт
    ради одного поля был бы лишним.
    """

    season: Season
    url: str | None = None

    @model_validator(mode="after")
    def _forbid_all(self) -> SiteThemeMusicUpdateInput:
        if self.season is Season.ALL:
            raise ValueError("season не может быть 'all' — трек привязывается к конкретному сезону")
        return self
