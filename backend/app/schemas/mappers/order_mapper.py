"""
Не имеет прямого TS-аналога файлом (на фронте `OrderDTO` собирался inline
в `OrderService`), но это та же по сути операция, что и `toProductDTO`/
`toCategoryDTO` — выносим её сюда для единообразия слоя.
"""

from app.domain.entities.order import Order, OrderItem
from app.schemas.order import OrderDTO, OrderItemRead


def _map_item(item: OrderItem) -> OrderItemRead:
    return OrderItemRead.model_validate(item)


def to_order_dto(order: Order) -> OrderDTO:
    return OrderDTO(
        id=order.id,
        order_number=order.order_number,
        customer_id=order.customer_id,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        customer_email=order.customer_email,
        items=[_map_item(item) for item in order.items],
        status=order.status,
        total=order.total,
        comment=order.comment,
        delivery_city=order.delivery_city,
        delivery_street=order.delivery_street,
        delivery_building=order.delivery_building,
        delivery_apartment=order.delivery_apartment,
        delivery_landmark=order.delivery_landmark,
        coupon_code=order.coupon_code,
        discount_amount=order.discount_amount,
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        dispatched_at=order.dispatched_at,
        created_at=order.created_at,
        updated_at=order.updated_at,
    )
