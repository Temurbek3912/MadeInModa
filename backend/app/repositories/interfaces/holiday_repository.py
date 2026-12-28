"""Зеркало `IHolidayRepository.ts`."""

import uuid
from typing import Protocol

from app.domain.entities.holiday import Holiday
from app.schemas.holiday import HolidayUpdateInput


class IHolidayRepository(Protocol):
    async def find_all(self) -> list[Holiday]: ...

    async def find_active(self) -> list[Holiday]:
        """Только `is_active=True` — участвуют в авто-определении (см. HolidayService)."""
        ...

    async def find_by_id(self, id: uuid.UUID) -> Holiday | None: ...

    async def update(self, id: uuid.UUID, input: HolidayUpdateInput) -> Holiday: ...
