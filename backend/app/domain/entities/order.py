"""Зеркало `Order.ts`."""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime

from app.domain.entities.shared import BaseEntity
from app.domain.enums import OrderStatus, PaymentMethod, PaymentStatus


@dataclass(kw_only=True)
class OrderItem:
    """Снимок позиции на момент заказа — нет жизненного цикла отдельно от Order."""

    id: uuid.UUID
    product_id: uuid.UUID
    variant_id: uuid.UUID
    product_name_snapshot: str
    size: str
    color_name: str
    quantity: int
    unit_price: int


@dataclass(kw_only=True)
class Order(BaseEntity):
    order_number: str
    customer_id: uuid.UUID | None  # None для гостевого заказа
    customer_name: str
    customer_phone: str
    customer_email: str | None = None
    items: list[OrderItem] = field(default_factory=list)
    status: OrderStatus
    total: int
    comment: str | None = None
    # 2026-08-05: см. докстринг миграции bbbb946e5559.
    delivery_city: str | None = None
    delivery_street: str | None = None
    delivery_building: str | None = None
    delivery_apartment: str | None = None
    delivery_landmark: str | None = None
    coupon_code: str | None = None
    discount_amount: int = 0
    # Волна 1, п.1.5 техаудита от 2026-07-06 — см. докстринг `PaymentMethod`
    # в app/domain/enums.py.
    payment_method: PaymentMethod = PaymentMethod.CASH_ON_DELIVERY
    payment_status: PaymentStatus = PaymentStatus.UNPAID
    # 2026-08-11, по запросу владельца: "доставка через BTS или другую
    # службу" — магазин работает с ВНЕШНИМИ курьерскими службами без
    # API-интеграции (узнать, что посылка реально доставлена, неоткуда,
    # кроме как позвонить/спросить). Сотрудник вручную отмечает момент
    # передачи заказа в доставку — намеренно ОТДЕЛЬНОЕ измерение от
    # `OrderStatus`, не новое значение статуса: не каждый заказ вообще
    # идёт через курьера (самовывоз — статус READY, "готов к выдаче", уже
    # существует и не про доставку), а `READY` товар и доставленный товар —
    # разные, не вложенные друг в друга понятия. Тот же принцип, что уже
    # применён к `payment_status` выше (см. докстринг PaymentStatus).
    # `None` — ещё не передан в доставку (или доставка не требуется).
    dispatched_at: datetime | None = None


def calculate_order_total(items: list[OrderItem]) -> int:
    return sum(item.unit_price * item.quantity for item in items)


ORDER_STATUS_LABELS: dict[OrderStatus, str] = {
    OrderStatus.PENDING: "Ожидает",
    OrderStatus.CONFIRMED: "Подтверждён",
    OrderStatus.PROCESSING: "В работе",
    OrderStatus.READY: "Готов к выдаче",
    OrderStatus.DELIVERED: "Доставлен",
    OrderStatus.CANCELLED: "Отменён",
}

# Граф разрешённых переходов статуса — перенесён из OrderService.ts (используется
# Service-слоем в Фазе E), фиксируем здесь как доменный факт, а не деталь реализации.
ORDER_STATUS_FLOW: dict[OrderStatus, list[OrderStatus]] = {
    OrderStatus.PENDING: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
    OrderStatus.CONFIRMED: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
    OrderStatus.PROCESSING: [OrderStatus.READY, OrderStatus.CANCELLED],
    # Из 'ready' отмена уже недоступна — товар физически подготовлен к выдаче
    # (1:1 порт OrderService.ts: `ready: ['delivered']`, БЕЗ 'cancelled').
    OrderStatus.READY: [OrderStatus.DELIVERED],
    OrderStatus.DELIVERED: [],
    OrderStatus.CANCELLED: [],
}
