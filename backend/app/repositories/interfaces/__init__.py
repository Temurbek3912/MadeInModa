"""
Контракты репозиториев (Protocol) — зеркало `core/repositories/interfaces/*.ts`
(11 файлов на фронте). Сервисный слой (Фаза E) зависит только от этих
протоколов, никогда от конкретной SQLAlchemy-реализации напрямую.
"""

from app.repositories.interfaces.activity_log_repository import IActivityLogRepository
from app.repositories.interfaces.auth_repository import IAuthRepository
from app.repositories.interfaces.category_repository import ICategoryRepository
from app.repositories.interfaces.discount_repository import ICouponRepository
from app.repositories.interfaces.employee_repository import IEmployeeRepository
from app.repositories.interfaces.favorite_repository import IFavoriteRepository
from app.repositories.interfaces.order_repository import IOrderRepository
from app.repositories.interfaces.product_repository import (
    IProductRepository,
    ProductPage,
    ProductQuery,
)
from app.repositories.interfaces.review_repository import IReviewRepository
from app.repositories.interfaces.sales_record_repository import ISalesRecordRepository
from app.repositories.interfaces.store_repository import IStoreRepository

__all__ = [
    "IActivityLogRepository",
    "IAuthRepository",
    "ICategoryRepository",
    "ICouponRepository",
    "IEmployeeRepository",
    "IFavoriteRepository",
    "IOrderRepository",
    "IProductRepository",
    "ProductPage",
    "ProductQuery",
    "IReviewRepository",
    "ISalesRecordRepository",
    "IStoreRepository",
]
