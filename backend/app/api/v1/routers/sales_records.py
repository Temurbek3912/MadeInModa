"""
Sales records router — тонкий HTTP-слой над SalesRecordService.

И список, и запись продажи требуют один и тот же `SALES_RECORD` —
подтверждено `AdminSidebar.tsx`, где весь раздел "Продажи в магазине"
гейтится единственным permission `sales.record`, без отдельного права на
просмотр.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.core.deps import CurrentUser, SalesRecordServiceDep, require_permission
from app.domain.enums import Permission
from app.schemas.sales_record import SalesRecordCreateInput, SalesRecordDTO

router = APIRouter(prefix="/sales-records", tags=["sales-records"])


@router.get("", response_model=list[SalesRecordDTO], summary="Список офлайн-продаж")
async def list_sales_records(
    service: SalesRecordServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.SALES_RECORD))],
) -> list[SalesRecordDTO]:
    records = await service.list_records()
    return [SalesRecordDTO.model_validate(r) for r in records]


@router.post(
    "",
    response_model=SalesRecordDTO,
    status_code=status.HTTP_201_CREATED,
    summary="Записать офлайн-продажу (списывает остаток варианта)",
)
async def record_sale(
    body: SalesRecordCreateInput,
    service: SalesRecordServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.SALES_RECORD))],
) -> SalesRecordDTO:
    record = await service.record(body, actor_id=current_user.id, actor_name=current_user.full_name)
    return SalesRecordDTO.model_validate(record)
