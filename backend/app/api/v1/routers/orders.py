"""
Orders router — тонкий HTTP-слой над OrderService.

POST (создание заказа) — публичный: это чекаут покупателя, не
административное действие, аутентификация не требуется (гостевой заказ,
`customer_id=None`, см. `Order` domain-сущность).
GET/PATCH — административные, требуют `ORDERS_VIEW`/`ORDERS_MANAGE`.

ВАЖНО: здесь намеренно нет `from __future__ import annotations` — со
строковыми (отложенными) аннотациями декоратор `@limiter.limit()`
(slowapi) не может правильно разрешить тип `body: OrderCreateInput` при
построении OpenAPI-схемы, FastAPI ошибочно принимает его за query-параметр
(см. волна 1, п.1.4 техаудита от 2026-07-06 — обнаружено при добавлении
rate limiting на `POST /orders`).
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, status

from app.core.deps import (
    CurrentCustomerDep,
    CurrentUser,
    OptionalCurrentCustomerDep,
    OrderServiceDep,
    require_permission,
)
from app.core.error_messages import error_message
from app.core.exceptions import NotFoundError
from app.core.rate_limit import limiter, orders_limit
from app.domain.enums import Locale, Permission
from app.schemas.mappers.order_mapper import to_order_dto
from app.schemas.order import OrderCreateInput, OrderDTO, OrderStatusUpdateInput

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post(
    "",
    response_model=OrderDTO,
    status_code=status.HTTP_201_CREATED,
    summary="Оформить заказ (гостевой ИЛИ вошедший покупатель, публичный эндпоинт)",
)
@limiter.limit(orders_limit)
async def create_order(
    request: Request,
    body: OrderCreateInput,
    service: OrderServiceDep,
    current_customer: OptionalCurrentCustomerDep,
    locale: Locale = Query(Locale.RU, description="Локаль для текста ошибок валидации"),
) -> OrderDTO:
    """
    2026-07: customer_id берётся ТОЛЬКО из верифицированного access-токена
    (если он есть и валиден) — никогда из тела запроса. Анонимный
    покупатель не может подставить чужой customer_id в JSON, потому что
    OrderCreateInput вообще не содержит такого поля.
    """
    customer_id = current_customer.id if current_customer else None
    order = await service.create(body, locale=locale, customer_id=customer_id)
    return to_order_dto(order)


@router.get(
    "/track",
    response_model=OrderDTO,
    summary="Отследить заказ по номеру и телефону (гостевой, публичный эндпоинт)",
)
@limiter.limit(orders_limit)
async def track_order(
    request: Request,
    service: OrderServiceDep,
    order_number: str = Query(..., description="Номер заказа, например '#123'"),
    phone: str = Query(..., description="Телефон, указанный при оформлении заказа"),
    locale: Locale = Query(Locale.RU, description="Локаль для текста ошибки, если не найден"),
) -> OrderDTO:
    """
    Волна 2, п.2.3 техаудита от 2026-07-06. ВАЖНО: этот роут зарегистрирован
    ДО `GET /orders/{id}` намеренно — иначе `/orders/track` было бы
    перехвачено более общим `{id}` (и упало бы на попытке распарсить
    "track" как UUID) раньше, чем дошло бы сюда.

    Несовпадение телефона трактуется как "не найдено" (см. докстринг
    `OrderService.track`), поэтому единственный код ошибки — 404, без
    отдельного "неверный телефон".
    """
    order = await service.track(order_number, phone)
    if order is None:
        raise NotFoundError(error_message("order_not_found", locale))
    return to_order_dto(order)


@router.get(
    "/my",
    response_model=list[OrderDTO],
    summary="Заказы текущего вошедшего покупателя (публичный, требует входа через Google)",
)
async def list_my_orders(
    service: OrderServiceDep, current_customer: CurrentCustomerDep
) -> list[OrderDTO]:
    """
    2026-07: зарегистрирован ДО `GET /orders/{id}` — та же причина, что и у
    `/track` выше (иначе "my" было бы перехвачено как {id} и упало бы на
    попытке распарсить его как UUID).

    В отличие от /track (гостевое, номер+телефон вручную) — здесь личность
    уже подтверждена токеном, эндпоинт просто отдаёт всё, что накопилось
    под этим customer_id. Только заказы, оформленные УЖЕ вошедшим — см.
    докстринг OrderService.list_for_customer.
    """
    orders = await service.list_for_customer(current_customer.id)
    return [to_order_dto(o) for o in orders]


@router.get("", response_model=list[OrderDTO], summary="Список заказов")
async def list_orders(
    service: OrderServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.ORDERS_VIEW))],
) -> list[OrderDTO]:
    orders = await service.list_orders()
    return [to_order_dto(o) for o in orders]


@router.get("/{id}", response_model=OrderDTO, summary="Заказ по id")
async def get_order(
    id: UUID,
    service: OrderServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.ORDERS_VIEW))],
) -> OrderDTO:
    order = await service.get_by_id(id)
    if order is None:
        raise NotFoundError(f"Заказ {id} не найден")
    return to_order_dto(order)


@router.patch("/{id}/status", response_model=OrderDTO, summary="Изменить статус заказа")
async def update_order_status(
    id: UUID,
    body: OrderStatusUpdateInput,
    service: OrderServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.ORDERS_MANAGE))],
) -> OrderDTO:
    order = await service.update_status(
        id, body.status, actor_id=current_user.id, actor_name=current_user.full_name
    )
    return to_order_dto(order)


@router.patch(
    "/{id}/mark-paid",
    response_model=OrderDTO,
    summary="Отметить заказ как оплаченный (наложенный платёж)",
)
async def mark_order_paid(
    id: UUID,
    service: OrderServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.ORDERS_MANAGE))],
) -> OrderDTO:
    """
    Волна 1, п.1.5 техаудита от 2026-07-06: единственный сейчас поддерживаемый
    способ оплаты — наложенный платёж (см. `PaymentMethod` в
    `app/domain/enums.py`), поэтому факт оплаты фиксируется сотрудником
    вручную (получил деньги от курьера/на кассе), а не автоматически через
    webhook платёжного шлюза.
    """
    order = await service.mark_as_paid(
        id, actor_id=current_user.id, actor_name=current_user.full_name
    )
    return to_order_dto(order)


@router.patch(
    "/{id}/mark-dispatched",
    response_model=OrderDTO,
    summary="Отметить заказ переданным в доставку",
)
async def mark_order_dispatched(
    id: UUID,
    service: OrderServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.ORDERS_MANAGE))],
) -> OrderDTO:
    """
    2026-08-11, Telegram-интеграция (по запросу владельца): сотрудник
    фиксирует передачу заказа во внешнюю службу доставки (BTS и подобные —
    без API-интеграции, узнать о реальной доставке неоткуда). Если у
    заказа есть покупатель с подключённым Telegram — уходит уведомление
    "заказ отправлен, скоро будет у вас" (см. OrderService.mark_as_dispatched).
    """
    order = await service.mark_as_dispatched(
        id, actor_id=current_user.id, actor_name=current_user.full_name
    )
    return to_order_dto(order)
