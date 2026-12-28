"""
Зеркало `HolidayService.ts`.

2026-08-11, фаза "сезоны/праздники" (Phase C). `is_holiday_active()` и
`resolve_active_holiday()` — используются также из `SiteThemeService`
(п.C2 плана: авто-режим праздника проверяет ИМЕННО эту функцию), поэтому
живут здесь как переиспользуемые функции модуля, а не только методы класса.
"""

from __future__ import annotations

import uuid
from datetime import date, timedelta

from app.domain.entities.holiday import Holiday
from app.domain.enums import ActivityAction, ActivityEntityType
from app.repositories.interfaces.holiday_repository import IHolidayRepository
from app.schemas.holiday import HolidayDTO, HolidayUpdateInput
from app.schemas.mappers.holiday_mapper import to_holiday_dto
from app.services.activity_log_service import ActivityLogService

# 2026-08-11: "нужно чтобы он поменялся до пару дней до праздника... примерно
# 7 дней чтобы хотя бы праздничное оформление было" — праздничное оформление
# в авто-режиме включается ЗАРАНЕЕ, не точно в день праздника.
DEFAULT_LEAD_DAYS = 7


def is_holiday_active(holiday: Holiday, today: date, lead_days: int = DEFAULT_LEAD_DAYS) -> bool:
    """
    `today` попадает в [start_month/start_day - lead_days; end_month/end_day].
    Дата хранится как месяц+день без года (повторяется ежегодно) — чтобы
    корректно работала арифметика "минус N дней" НЕ по MM-DD-парам напрямую
    (там просто нет понятия "вычесть 7 дней" без знания, сколько дней в
    предыдущем месяце), а через реальные `date`, перебираем все года, в
    которых окно потенциально может задевать `today` (годом раньше/позже
    на случай переноса через границу года — см. докстринг Holiday), и
    проверяем каждое.
    """
    for year_offset in (-1, 0, 1):
        end_year = today.year + year_offset
        try:
            end = date(end_year, holiday.end_month, holiday.end_day)
        except ValueError:
            continue  # невалидная дата (защита; валидатор схемы такое уже отсеивает)

        # Если start "после" end по месяцу/дню — праздник оборачивается через
        # границу года (Новый год: start=31.12, end=01.01) — начало ищем в
        # ГОД РАНЬШЕ относительно года конца.
        start_year = end_year
        if (holiday.start_month, holiday.start_day) > (holiday.end_month, holiday.end_day):
            start_year = end_year - 1
        try:
            core_start = date(start_year, holiday.start_month, holiday.start_day)
        except ValueError:
            continue

        window_start = core_start - timedelta(days=lead_days)
        if window_start <= today <= end:
            return True
    return False


def resolve_active_holiday(
    holidays: list[Holiday], override_id: uuid.UUID | None, today: date
) -> Holiday | None:
    """
    `override_id` задан — форсирован конкретный праздник (даже если по датам
    сейчас "не его время" — это осознанный ручной выбор админа). `None` —
    авто: первый активный праздник, чьё окно (см. is_holiday_active)
    содержит `today`. Порядок в `holidays` (по start_month/start_day, см.
    репозиторий) определяет, какой выигрывает при пересечении окон —
    в реальных данных это маловероятно, но детерминированный порядок лучше,
    чем полагаться на порядок ответа БД.

    `is_active=False` — праздник не показывается НИ В КАКОМ режиме, включая
    ручной override: если админ выключил праздник (например, ошибся при
    создании), а потом забыл снять с него ручной override — сайт не должен
    продолжать показывать выключенный праздник только потому, что override
    формально всё ещё указывает на него.
    """
    if override_id is not None:
        return next((h for h in holidays if h.id == override_id and h.is_active), None)
    return next((h for h in holidays if h.is_active and is_holiday_active(h, today)), None)


class HolidayService:
    def __init__(self, repository: IHolidayRepository, activity_log: ActivityLogService) -> None:
        self._repository = repository
        self._activity_log = activity_log

    async def list_all(self) -> list[HolidayDTO]:
        holidays = await self._repository.find_all()
        return [to_holiday_dto(h) for h in holidays]

    async def update(
        self, id: uuid.UUID, input: HolidayUpdateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> HolidayDTO:
        holiday = await self._repository.update(id, input)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.HOLIDAY,
            entity_id=id,
            entity_label=holiday.name,
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        return to_holiday_dto(holiday)
