"""
Импортирует все ORM-модули, чтобы они зарегистрировались в `Base.metadata`
ДО того, как Alembic (autogenerate) или `Base.metadata.create_all()` к ней
обратятся. Порядок импорта не важен — SQLAlchemy резолвит foreign key
зависимости между таблицами самостоятельно (топологическая сортировка).
"""

from app.db.models.activity_log import ActivityLog
from app.db.models.category import Category, CategorySeoTranslation, CategoryTranslation
from app.db.models.customer import Customer
from app.db.models.discount import Coupon, Discount
from app.db.models.employee import Employee, EmployeeCredential
from app.db.models.favorite import Favorite
from app.db.models.holiday import Holiday
from app.db.models.order import Order, OrderItem
from app.db.models.product import (
    Product,
    ProductImage,
    ProductImageAltTranslation,
    ProductSeoTranslation,
    ProductTranslation,
    ProductVariant,
)
from app.db.models.review import Review
from app.db.models.sales_record import SalesRecord
from app.db.models.site_theme import SiteThemeSettings
from app.db.models.store import Store, StoreTranslation

__all__ = [
    "ActivityLog",
    "Category",
    "CategorySeoTranslation",
    "CategoryTranslation",
    "Coupon",
    "Customer",
    "Discount",
    "Employee",
    "EmployeeCredential",
    "Favorite",
    "Holiday",
    "Order",
    "OrderItem",
    "Product",
    "ProductImage",
    "ProductImageAltTranslation",
    "ProductSeoTranslation",
    "ProductTranslation",
    "ProductVariant",
    "Review",
    "SalesRecord",
    "SiteThemeSettings",
    "Store",
    "StoreTranslation",
]
