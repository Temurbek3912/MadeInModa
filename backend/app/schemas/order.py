"""
Зеркало `OrderDTO` (из OrderDTO.ts) + `IOrderRepository.ts`.

ВАЖНОЕ ОТСТУПЛЕНИЕ ОТ ФРОНТЕНДА (явно зафиксировано, не молчаливое изменение):
TS `OrderCreateInput.items: Order['items']` принимает уже готовые `OrderItem[]`
целиком — включая `unitPrice` и `productNameSnapshot`. Это было нормально для
localStorage-репозитория (фронт сам себе доверяет), но для реального backend'а
это уязвимость: злоумышленник может отправить `unitPrice: 1` и купить товар
за сум. Здесь `OrderCreateInput.items` принимает ТОЛЬКО `productId`/`variantId`/
`quantity` — цену, снимок названия и `id` позиции Service-слой (Фаза E)
резолвит самостоятельно из актуального `Product`/`ProductVariant` в БД.

Это не требует переписывания UI/хуков/компонентов фронта (запрещено
требованием 1) — меняется только ещё не написанный `ApiOrderRepository.create()`
(Фаза I), который и должен сформировать тело запроса в этом виде.
"""

import uuid
from datetime import datetime

from pydantic import Field

from app.domain.enums import OrderStatus, PaymentMethod, PaymentStatus
from app.schemas.base import CamelModel
from app.schemas.validators import OptionalEmailStr, PhoneStr

# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------


class OrderItemRead(CamelModel):
    """
    Pydantic-зеркало domain `OrderItem` (app/domain/entities/order.py) —
    нужно отдельно от domain-dataclass'а, чтобы поля сериализовались в
    camelCase (как и весь остальной ответ), а не как plain-dataclass attrs.
    """

    id: uuid.UUID
    product_id: uuid.UUID
    variant_id: uuid.UUID
    product_name_snapshot: str
    size: str
    color_name: str
    quantity: int
    unit_price: int


class OrderDTO(CamelModel):
    id: uuid.UUID
    order_number: str
    customer_id: uuid.UUID | None = None
    customer_name: str
    customer_phone: str
    customer_email: str | None = None
    items: list[OrderItemRead]
    status: OrderStatus
    total: int
    comment: str | None = None
    delivery_city: str | None = None
    delivery_street: str | None = None
    delivery_building: str | None = None
    delivery_apartment: str | None = None
    delivery_landmark: str | None = None
    coupon_code: str | None = None
    discount_amount: int
    payment_method: PaymentMethod
    payment_status: PaymentStatus
    # 2026-08-11, Telegram-интеграция: см. докстринг Order.dispatched_at.
    dispatched_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Input
# ---------------------------------------------------------------------------


class OrderItemInput(CamelModel):
    """См. докстринг модуля — НЕ принимает цену/снимок названия от клиента."""

    product_id: uuid.UUID
    variant_id: uuid.UUID
    quantity: int = Field(gt=0)


class OrderCreateInput(CamelModel):
    # 2026-08-28, раздел 12 ТЗ: было без min_length — пустая строка "" технически
    # проходила как валидное значение для формально обязательного поля.
    customer_name: str = Field(min_length=1, max_length=255)  # orders.customer_name: String(255)
    # 2026-08-28: было `str = Field(max_length=32)` — вообще без проверки
    # формата. Курьер реально звонит по этому номеру для доставки — заказ с
    # телефоном вида "1" или пробелами раньше проходил без единой ошибки.
    # См. докстринг PhoneStr — валидация намеренно мягкая (мин. цифр, а не
    # привязка к формату одной страны), т.к. покупатели вводят номер по-разному.
    customer_phone: PhoneStr = Field(max_length=32)  # orders.customer_phone: String(32)
    customer_email: OptionalEmailStr = Field(default=None, max_length=255)
    items: list[OrderItemInput]
    comment: str | None = None  # orders.comment: Text — без ограничения в БД
    # 2026-08-05: см. докстринг миграции bbbb946e5559 — раньше адрес нигде
    # структурированно не хранился. Опциональные и здесь тоже (не только в
    # модели) — обязательность полей задаёт форма чекаута на фронте, не API.
    delivery_city: str | None = Field(default=None, max_length=120)
    delivery_street: str | None = Field(default=None, max_length=255)
    delivery_building: str | None = Field(default=None, max_length=50)
    delivery_apartment: str | None = Field(default=None, max_length=50)
    delivery_landmark: str | None = Field(default=None, max_length=255)
    coupon_code: str | None = Field(default=None, max_length=50)  # coupons.code: String(50)


class OrderStatusUpdateInput(CamelModel):
    status: OrderStatus
