"""ORM-модели заказа. Зеркало `Order.ts`."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.db.sa_enums import OrderStatusType, PaymentMethodType, PaymentStatusType
from app.domain.enums import OrderStatus, PaymentMethod, PaymentStatus


class Order(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "orders"

    order_number: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    customer_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("customers.id"), nullable=True, index=True
    )
    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    customer_phone: Mapped[str] = mapped_column(String(32), nullable=False)
    customer_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[OrderStatus] = mapped_column(
        OrderStatusType, nullable=False, default=OrderStatus.PENDING, index=True
    )
    total: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    # 2026-08-05: раньше адрес доставки нигде не хранился структурированно —
    # только свободный текст в comment выше, менеджер уточнял адрес по
    # телефону после заказа. Все nullable — старые заказы их не имеют,
    # и это не обязательные поля на уровне БД (обязательность — на уровне
    # формы чекаута, см. frontend).
    delivery_city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    delivery_street: Mapped[str | None] = mapped_column(String(255), nullable=True)
    delivery_building: Mapped[str | None] = mapped_column(String(50), nullable=True)
    delivery_apartment: Mapped[str | None] = mapped_column(String(50), nullable=True)
    delivery_landmark: Mapped[str | None] = mapped_column(String(255), nullable=True)
    coupon_code: Mapped[str | None] = mapped_column(String(50), nullable=True)
    discount_amount: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # Волна 1, п.1.5 техаудита от 2026-07-06 — см. докстринг `PaymentMethod`
    # в app/domain/enums.py: явное решение "оплата при получении" вместо
    # молчаливого отсутствия статуса оплаты.
    payment_method: Mapped[PaymentMethod] = mapped_column(
        PaymentMethodType, nullable=False, default=PaymentMethod.CASH_ON_DELIVERY
    )
    payment_status: Mapped[PaymentStatus] = mapped_column(
        PaymentStatusType, nullable=False, default=PaymentStatus.UNPAID, index=True
    )
    # 2026-08-11: см. докстринг в domain/entities/order.py — отдельное от
    # OrderStatus измерение, момент передачи заказа во внешнюю службу доставки.
    dispatched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    items: Mapped[list[OrderItem]] = relationship(
        back_populates="order", cascade="all, delete-orphan", lazy="selectin"
    )


class OrderItem(UUIDPrimaryKeyMixin, Base):
    """
    Снимок позиции на момент заказа — не имеет собственных `created_at`/`updated_at`,
    т.к. живёт и умирает строго вместе с родительским Order (никогда не меняется
    отдельно от него).
    """

    __tablename__ = "order_items"

    order_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("products.id"), nullable=False
    )
    variant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("product_variants.id"), nullable=False
    )
    product_name_snapshot: Mapped[str] = mapped_column(String(500), nullable=False)
    size: Mapped[str] = mapped_column(String(50), nullable=False)
    color_name: Mapped[str] = mapped_column(String(100), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[int] = mapped_column(Integer, nullable=False)

    order: Mapped[Order] = relationship(back_populates="items")
