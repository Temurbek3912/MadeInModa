"""
Единый источник истины для всех enum'ов проекта.

Эти типы используются ОБОИМИ слоями:
- app/domain/entities/*  — как типы полей чистых dataclass-сущностей
- app/db/models/*        — как backing-тип для SQLAlchemy `Enum(...)` колонок

Так мы не дублируем список значений в двух местах (требование проекта:
не создавать дублирующие модели). Значения строк подобраны 1:1 с
TypeScript-литералами из frontend (`core/domain/*.ts`), чтобы будущий JSON
API не требовал маппинга на фронте.
"""

from enum import StrEnum


class Locale(StrEnum):
    """Соответствует `Locale = 'ru' | 'uz' | 'en'` (shared/primitives.ts)."""

    RU = "ru"
    UZ = "uz"
    EN = "en"


SUPPORTED_LOCALES: tuple[Locale, ...] = (Locale.RU, Locale.UZ, Locale.EN)
DEFAULT_LOCALE: Locale = Locale.RU


class ProductStatus(StrEnum):
    """Product.ts: ProductStatus."""

    ACTIVE = "active"
    DRAFT = "draft"
    ARCHIVED = "archived"


class Season(StrEnum):
    """Product.ts: Season."""

    SPRING = "spring"
    SUMMER = "summer"
    AUTUMN = "autumn"
    WINTER = "winter"
    ALL = "all"


class VariantAvailability(StrEnum):
    """Product.ts: VariantAvailability."""

    IN_STOCK = "in_stock"
    LOW_STOCK = "low_stock"
    OUT_OF_STOCK = "out_of_stock"


# 23.08.2026, найдено при аудите: изначально этот набор пар был захардкожен
# только в ProductService.adjust_variant_stock (алерт "мало на складе" для
# РУЧНОГО изменения остатка в админке). Выяснилось, что остаток СПИСЫВАЕТСЯ
# ЕЩЁ и при создании заказа — через отдельный атомарный UPDATE в
# order_repository.py, В ОБХОД adjust_variant_stock (осознанно, ради
# атомарности `WHERE stock >= quantity`, см. докстринг там). Это был
# основной, самый частый в реальной жизни путь списания остатка — алерт
# должен был сработать и здесь тоже, но не срабатывал вообще, потому что
# OrderService ничего не знал об этой логике. Общая константа — чтобы
# оба места (ProductService и OrderService) не могли молча разойтись, если
# кто-то поправит одно и забудет другое (как уже один раз случилось).
WORSENING_STOCK_TRANSITIONS: frozenset[tuple[VariantAvailability, VariantAvailability]] = frozenset(
    {
        (VariantAvailability.IN_STOCK, VariantAvailability.LOW_STOCK),
        (VariantAvailability.IN_STOCK, VariantAvailability.OUT_OF_STOCK),
        (VariantAvailability.LOW_STOCK, VariantAvailability.OUT_OF_STOCK),
    }
)


class OrderStatus(StrEnum):
    """Order.ts: OrderStatus. Порядок перечисления = ORDER_STATUS_FLOW на фронте."""

    PENDING = "pending"
    CONFIRMED = "confirmed"
    PROCESSING = "processing"
    READY = "ready"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


class PaymentMethod(StrEnum):
    """
    Волна 1, п.1.5 техаудита от 2026-07-06: явное решение по оплате.

    БЫЛО: статус заказа отражал только этап выполнения, факт оплаты нигде
    не фиксировался — ни интеграции платёжного шлюза, ни статуса "оплачено".

    РЕШЕНИЕ (осознанное, вариант Б из аудита — зафиксировано здесь, а не
    оставлено как пробел): оплата при получении (наложенный платёж/оплата
    наличными или картой курьеру) — единственный поддерживаемый способ на
    данном этапе. Интеграция реального платёжного шлюза (Payme/Click/Uzcard
    для локального рынка) — предмет отдельной фазы, требует реальных
    мерчант-аккаунтов и НЕ должна имитироваться (см. `README.md`, раздел
    "Оплата").
    """

    CASH_ON_DELIVERY = "cash_on_delivery"


class PaymentStatus(StrEnum):
    """
    Факт оплаты — намеренно ОТДЕЛЬНОЕ измерение от `OrderStatus` (этап
    выполнения). Заказ может быть, например, `delivered`, но ещё не
    оплачен (курьер не довёз наличные до кассы) — смешивать эти два
    состояния в одном enum было бы концептуальной ошибкой.
    """

    UNPAID = "unpaid"
    PAID = "paid"


class ActivityEntityType(StrEnum):
    """ActivityLog.ts: ActivityEntityType."""

    PRODUCT = "product"
    VARIANT = "variant"
    CATEGORY = "category"
    EMPLOYEE = "employee"
    ORDER = "order"
    COUPON = "coupon"
    SITE_THEME = "site_theme"  # 2026-08-11: фаза "сезоны" — кто/когда менял оформление сайта
    HOLIDAY = "holiday"  # 2026-08-11: фаза "сезоны/праздники" — CRUD праздников
    STORE = "store"  # 23.09.2026: CRUD магазинов — миграция aaaa1f4c7e21


class ActivityAction(StrEnum):
    """ActivityLog.ts: ActivityAction."""

    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"
    STATUS_CHANGE = "status_change"


class DiscountType(StrEnum):
    """Discount.ts: DiscountType."""

    PERCENTAGE = "percentage"
    FIXED_AMOUNT = "fixed_amount"


class RoleName(StrEnum):
    """Employee.ts: RoleName. Решение зафиксировано: имена ролей не меняются."""

    OWNER = "owner"
    ADMINISTRATOR = "administrator"
    MANAGER = "manager"
    SELLER = "seller"


class Permission(StrEnum):
    """Employee.ts: Permission (11 строк)."""

    PRODUCTS_VIEW = "products.view"
    PRODUCTS_MANAGE = "products.manage"
    CATEGORIES_MANAGE = "categories.manage"
    ORDERS_VIEW = "orders.view"
    ORDERS_MANAGE = "orders.manage"
    SALES_RECORD = "sales.record"
    EMPLOYEES_VIEW = "employees.view"
    EMPLOYEES_MANAGE = "employees.manage"
    NEWS_MANAGE = "news.manage"
    SETTINGS_MANAGE = "settings.manage"
    ANALYTICS_VIEW = "analytics.view"
    STORES_MANAGE = "stores.manage"  # 23.09.2026: CRUD магазинов из админки
