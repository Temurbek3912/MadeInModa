"""
Единые экземпляры `sqlalchemy.Enum(...)` — по одному на каждый domain-enum.

Зачем отдельный файл: PostgreSQL ENUM — именованный тип на уровне БД
(`CREATE TYPE locale AS ENUM (...)`). Если колонки в разных таблицах
объявляют `Enum(Locale, name="locale")` каждая своим вызовом, легко
разойтись в `values_callable`/параметрах. Здесь — один объект на enum,
импортируемый везде, где нужен (products, categories, stores, ...).

`values_callable` обязателен: без него SQLAlchemy по умолчанию хранит в БД
*имя* члена Python-enum (`"RU"`), а не его значение (`"ru"`) — а нам нужно
именно строковое значение, совпадающее с литералами на фронте.
"""

from enum import Enum

from sqlalchemy import Enum as SAEnum

from app.domain.enums import (
    ActivityAction,
    ActivityEntityType,
    DiscountType,
    Locale,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    Permission,
    ProductStatus,
    RoleName,
    Season,
    VariantAvailability,
)


def _values(enum_cls: type[Enum]) -> list[str]:
    return [member.value for member in enum_cls]


LocaleType = SAEnum(Locale, name="locale", values_callable=_values)
ProductStatusType = SAEnum(ProductStatus, name="product_status", values_callable=_values)
SeasonType = SAEnum(Season, name="season", values_callable=_values)
VariantAvailabilityType = SAEnum(
    VariantAvailability, name="variant_availability", values_callable=_values
)
OrderStatusType = SAEnum(OrderStatus, name="order_status", values_callable=_values)
PaymentMethodType = SAEnum(PaymentMethod, name="payment_method", values_callable=_values)
PaymentStatusType = SAEnum(PaymentStatus, name="payment_status", values_callable=_values)
ActivityEntityTypeType = SAEnum(
    ActivityEntityType, name="activity_entity_type", values_callable=_values
)
ActivityActionType = SAEnum(ActivityAction, name="activity_action", values_callable=_values)
DiscountTypeType = SAEnum(DiscountType, name="discount_type", values_callable=_values)
RoleNameType = SAEnum(RoleName, name="role_name", values_callable=_values)
PermissionType = SAEnum(Permission, name="permission", values_callable=_values)
