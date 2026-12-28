"""Зеркало `ISalesRecordRepository.ts`."""

import uuid
from typing import Protocol

from app.domain.entities.sales_record import SalesRecord
from app.schemas.sales_record import SalesRecordCreateInput


class ISalesRecordRepository(Protocol):
    async def find_all(self) -> list[SalesRecord]: ...

    async def create(
        self, input: SalesRecordCreateInput, *, employee_id: uuid.UUID, employee_name: str
    ) -> SalesRecord:
        """
        `employee_id`/`employee_name` — резолвятся сервисом из авторизованного
        `current_user`, а не из `SalesRecordCreateInput` (см. докстринг
        `app/schemas/sales_record.py` — предотвращает запись продажи от
        имени другого сотрудника).
        """
        ...
