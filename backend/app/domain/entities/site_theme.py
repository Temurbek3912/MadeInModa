"""
Зеркало `SiteThemeSettings.ts`.

2026-08-11, фаза "сезоны" (п.B1 плана): синглтон-настройка — ровно одна
строка в БД (см. докстринг в `db/models/site_theme.py` про фиксированный id).

`season_override`:
  - `None`   — режим "авто": активный сезон вычисляется из календарной даты
    (см. `services/site_theme_service.py::calculate_calendar_season`);
  - `Season.ALL` — режим "дефолтное оформление" (нейтральный вид сайта);
  - конкретный `Season` — режим "вручную": админ форсирует этот сезон
    независимо от даты, пока сам не сбросит на авто.

`holiday_override` (2026-08-11, фаза "сезоны/праздники", Phase C):
  - `None` — режим "авто": активный праздник определяется по датам (см.
    `services/holiday_service.py::resolve_active_holiday`, с запасом
    заранее — `DEFAULT_LEAD_DAYS`);
  - id конкретного праздника — форсирован вручную, независимо от даты.
  Праздник, когда активен, ПОДМЕНЯЕТ отображаемый сезон целиком (Новый год
  ЕСТЬ зимнее оформление, не наложение поверх него — см. докстринг
  SiteThemeService._resolve_active_holiday), поэтому нет отдельного
  "выключить праздник" состояния: если в авто-режиме ни один праздник не
  попадает в свой период — активного праздника просто нет.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from app.domain.entities.shared import BaseEntity
from app.domain.enums import Season


@dataclass(kw_only=True)
class SiteThemeSettings(BaseEntity):
    season_override: Season | None
    holiday_override: uuid.UUID | None
    # 2026-08-11, Phase D: по треку на сезон (не для праздников — у них
    # свой music_url прямо на Holiday, см. domain/entities/holiday.py).
    # None — владелец ещё не добавил трек для этого сезона.
    music_url_spring: str | None = None
    music_url_summer: str | None = None
    music_url_autumn: str | None = None
    music_url_winter: str | None = None
