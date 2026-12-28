"""Зеркало `holidayMapper.ts`."""

from app.domain.entities.holiday import Holiday
from app.schemas.holiday import HolidayDTO


def to_holiday_dto(holiday: Holiday) -> HolidayDTO:
    return HolidayDTO(
        id=holiday.id,
        key=holiday.key,
        name=holiday.name,
        start_month=holiday.start_month,
        start_day=holiday.start_day,
        end_month=holiday.end_month,
        end_day=holiday.end_day,
        is_active=holiday.is_active,
        music_url=holiday.music_url,
    )
