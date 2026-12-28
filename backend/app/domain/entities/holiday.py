"""Зеркало `Holiday.ts`."""

from __future__ import annotations

from dataclasses import dataclass

from app.domain.entities.shared import BaseEntity


@dataclass(kw_only=True)
class Holiday(BaseEntity):
    """
    2026-08-11, фаза "сезоны/праздники" (Phase C). Дата — месяц+день БЕЗ
    года (повторяется каждый год), не datetime с конкретным годом, как у
    Discount/Coupon (starts_at/ends_at) — те одноразовые ("акция с 25 по
    31 декабря 2026"), а праздник — ежегодно повторяющийся ("Новый год —
    всегда 31 дек/1 янв"). `end_month/end_day` может быть МЕНЬШЕ
    `start_month/start_day` — значит период оборачивается через границу
    года (типично для Нового года: start=31.12, end=01.01), см.
    `services/holiday_service.py::is_holiday_active`.

    Плавающие по лунному календарю праздники (Рамазан/Курбан хайит) хранятся
    так же (month/day), просто требуют ручного обновления дат админом
    каждый год — см. докстринг в holiday_service.py.
    """

    key: str  # slug, уникальный, латиницей — 'new_year', 'navruz' и т.д.
    name: str
    start_month: int
    start_day: int
    end_month: int
    end_day: int
    is_active: bool = True
    # 2026-08-11, Phase D: None — владелец ещё не добавил трек, кнопка музыки неактивна.
    music_url: str | None = None
