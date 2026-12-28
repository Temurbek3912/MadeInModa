"""
Зеркало `ISalesRecordRepository.ts`.

ОТСТУПЛЕНИЕ ОТ ФРОНТЕНДА (документировано, как и `OrderCreateInput` в Фазе C):
TS `SalesRecordCreateInput` принимал `productNameSnapshot`, `size`,
`colorName`, `storeNameSnapshot`, `employeeId`, `employeeNameSnapshot`
напрямую от клиента — безопасно для localStorage (клиент себе доверяет),
но два реальных риска для backend:
1. Снимки названия/размера/цвета/магазина, присланные клиентом, могут не
   совпадать с реальными данными в БД (испорченная историческая запись).
2. `employeeId`/`employeeNameSnapshot` от клиента позволили бы одному
   сотруднику записать продажу от имени ДРУГОГО (подмена ответственного
   за продажу — учётная/премиальная махинация).

Здесь клиент передаёт только то, что реально решает ОН: что продано,
сколько, по какой цене (цена — намеренно оставлена настраиваемой, в
отличие от Order: офлайн-продажа может законно иметь цену, отличную от
текущей цены варианта — торг, скидка на месте, распродажа брака) и в
каком магазине. Название товара/размер/цвет/магазин и личность сотрудника
резолвит сервер: имя — из авторизованного `current_user`
(`app/services/sales_record_service.py`), название/размер/цвет/магазин —
из актуальных `ProductVariant`/`Store` в БД.
"""

import uuid
from datetime import datetime

from pydantic import Field

from app.schemas.base import CamelModel


class SalesRecordCreateInput(CamelModel):
    product_id: uuid.UUID
    variant_id: uuid.UUID
    quantity: int = Field(gt=0)
    unit_price: int = Field(gt=0)
    store_id: uuid.UUID


class SalesRecordDTO(CamelModel):
    id: uuid.UUID
    product_id: uuid.UUID
    variant_id: uuid.UUID
    product_name_snapshot: str
    size: str
    color_name: str
    quantity: int
    unit_price: int
    store_id: uuid.UUID
    store_name_snapshot: str
    employee_id: uuid.UUID
    employee_name_snapshot: str
    created_at: datetime
    updated_at: datetime
