"""
Зеркало `HolidayDTO`/`HolidayUpdateInput` (IHolidayRepository.ts).

Создания нет — набор праздников фиксирован (см. routers/holidays.py).
"""

from __future__ import annotations

import calendar
import uuid

from pydantic import Field, model_validator

from app.schemas.base import CamelModel

_REFERENCE_YEAR = (
    2001  # невисокосный — 29 февраля здесь не бывает; праздники на эту дату не поддерживаем
)


class HolidayDTO(CamelModel):
    id: uuid.UUID
    key: str
    name: str
    start_month: int
    start_day: int
    end_month: int
    end_day: int
    is_active: bool
    music_url: str | None


class _HolidayDateFields(CamelModel):
    """
    Поля даты. `end_*` может
    быть МЕНЬШЕ `start_*` — оборот через границу года (Новый год: start=31.12,
    end=01.01), см. докстринг `domain/entities/holiday.py`, это НЕ ошибка
    валидации, а нормальный случай.
    """

    start_month: int = Field(ge=1, le=12)
    start_day: int = Field(ge=1, le=31)
    end_month: int = Field(ge=1, le=12)
    end_day: int = Field(ge=1, le=31)

    @model_validator(mode="after")
    def _validate_calendar_days(self) -> _HolidayDateFields:
        for month, day, label in (
            (self.start_month, self.start_day, "startDay"),
            (self.end_month, self.end_day, "endDay"),
        ):
            max_day = calendar.monthrange(_REFERENCE_YEAR, month)[1]
            if day > max_day:
                raise ValueError(
                    f"{label}: в месяце {month} не может быть {day} дней (максимум {max_day})"
                )
        return self


class HolidayUpdateInput(_HolidayDateFields):
    """
    `key` не редактируется — это стабильный идентификатор праздника, к которому
    привязан набор оформления на сайте (ёлка/олени для `new_year` и т.д.), а не
    отображаемое имя. Лишние поля в теле (в том числе `key`) молча игнорируются.
    """

    name: str = Field(min_length=1, max_length=255)
    is_active: bool = True
    music_url: str | None = Field(default=None, max_length=1000)
