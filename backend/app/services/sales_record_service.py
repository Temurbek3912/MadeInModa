"""
Зеркало `SalesRecordService.ts`.

`record()` списывает остаток у варианта — комментарий в самом
`SalesRecordService.ts` объясняет, что это уже исправление более старой
версии, где запись продажи не влияла на остаток. Здесь это делается через
`ProductService.adjust_variant_stock()` (та же зависимость, что и на
фронте — `SalesRecordServiceClass` импортирует `ProductService` напрямую,
не репозиторий), что попутно даёт бесплатный `ActivityLog`-след изменения
остатка (Фаза E).
"""

import uuid

from app.domain.entities.sales_record import SalesRecord
from app.repositories.interfaces.sales_record_repository import ISalesRecordRepository
from app.schemas.sales_record import SalesRecordCreateInput
from app.services.product_service import ProductService


class SalesRecordService:
    def __init__(
        self,
        sales_record_repository: ISalesRecordRepository,
        product_service: ProductService,
    ) -> None:
        self._sales_records = sales_record_repository
        self._products = product_service

    async def list_records(self) -> list[SalesRecord]:
        return await self._sales_records.find_all()

    async def record(
        self, input: SalesRecordCreateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> SalesRecord:
        sale = await self._sales_records.create(
            input, employee_id=actor_id, employee_name=actor_name
        )

        product = await self._products.get_domain_by_id(input.product_id)
        variant = (
            next((v for v in product.variants if v.id == input.variant_id), None)
            if product
            else None
        )
        if product is not None and variant is not None:
            await self._products.adjust_variant_stock(
                product.id,
                variant.id,
                variant.stock - input.quantity,
                actor_id=actor_id,
                actor_name=actor_name,
            )

        return sale
