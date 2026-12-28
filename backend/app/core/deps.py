"""
Дерево зависимостей FastAPI (`Depends()`).

Это единственное место, где Service-слой узнаёт о конкретной (SQLAlchemy)
реализации репозитория — сам `AuthService` зависит только от Protocol
(`IAuthRepository`/`IEmployeeRepository`), что и даёт инверсию зависимостей
и возможность подменить реализацию в тестах без единой правки сервиса.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable, Coroutine
from dataclasses import dataclass
from typing import Annotated, Any

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.redis_client import (
    CustomerRefreshTokenStore,
    RefreshTokenStore,
    get_customer_refresh_token_store,
    get_refresh_token_store,
)
from app.core.security import (
    AccessTokenPayload,
    decode_access_token,
    decode_customer_access_token,
)
from app.db.base import get_db, get_read_db
from app.domain.enums import Permission, RoleName
from app.repositories.filesystem.image_storage import LocalDiskImageStorage
from app.repositories.interfaces.image_storage import IImageStorage
from app.repositories.s3.image_storage import S3ImageStorage
from app.repositories.sqlalchemy.activity_log_repository import SQLAlchemyActivityLogRepository
from app.repositories.sqlalchemy.auth_repository import SQLAlchemyAuthRepository
from app.repositories.sqlalchemy.category_repository import SQLAlchemyCategoryRepository
from app.repositories.sqlalchemy.coupon_repository import SQLAlchemyCouponRepository
from app.repositories.sqlalchemy.customer_repository import SQLAlchemyCustomerRepository
from app.repositories.sqlalchemy.discount_campaign_repository import (
    SQLAlchemyDiscountCampaignRepository,
)
from app.repositories.sqlalchemy.employee_repository import SQLAlchemyEmployeeRepository
from app.repositories.sqlalchemy.favorite_repository import SQLAlchemyFavoriteRepository
from app.repositories.sqlalchemy.holiday_repository import SQLAlchemyHolidayRepository
from app.repositories.sqlalchemy.order_repository import SQLAlchemyOrderRepository
from app.repositories.sqlalchemy.product_repository import SQLAlchemyProductRepository
from app.repositories.sqlalchemy.review_repository import SQLAlchemyReviewRepository
from app.repositories.sqlalchemy.sales_record_repository import SQLAlchemySalesRecordRepository
from app.repositories.sqlalchemy.site_theme_repository import SQLAlchemySiteThemeRepository
from app.repositories.sqlalchemy.store_repository import SQLAlchemyStoreRepository
from app.services.activity_log_service import ActivityLogService
from app.services.auth_service import AuthService
from app.services.category_service import CategoryService
from app.services.customer_auth_service import CustomerAuthService
from app.services.discount_campaign_service import DiscountCampaignService
from app.services.discount_service import DiscountService
from app.services.employee_service import EmployeeService
from app.services.favorite_service import FavoriteService
from app.services.holiday_service import HolidayService
from app.services.image_upload_service import ImageUploadService
from app.services.order_service import OrderService
from app.services.product_service import ProductService
from app.services.review_service import ReviewService
from app.services.sales_record_service import SalesRecordService
from app.services.site_theme_service import SiteThemeService
from app.services.store_service import StoreService

# --- Инфраструктура ---------------------------------------------------------

DbSession = Annotated[AsyncSession, Depends(get_db)]
# Волна 3, п.C.2 техаудита от 2026-07-06: сессия на реплике для read-only
# путей каталога/поиска — см. докстринг app/db/base.py.
ReadDbSession = Annotated[AsyncSession, Depends(get_read_db)]
RefreshStore = Annotated[RefreshTokenStore, Depends(get_refresh_token_store)]
CustomerRefreshStore = Annotated[
    CustomerRefreshTokenStore, Depends(get_customer_refresh_token_store)
]


def get_employee_repository(
    session: DbSession, refresh_tokens: RefreshStore
) -> SQLAlchemyEmployeeRepository:
    return SQLAlchemyEmployeeRepository(session, refresh_tokens)


def get_auth_repository(session: DbSession) -> SQLAlchemyAuthRepository:
    return SQLAlchemyAuthRepository(session)


def get_auth_service(
    auth_repository: Annotated[SQLAlchemyAuthRepository, Depends(get_auth_repository)],
    employee_repository: Annotated[SQLAlchemyEmployeeRepository, Depends(get_employee_repository)],
    refresh_tokens: RefreshStore,
) -> AuthService:
    return AuthService(auth_repository, employee_repository, refresh_tokens)


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]


def get_customer_repository(session: DbSession) -> SQLAlchemyCustomerRepository:
    return SQLAlchemyCustomerRepository(session)


CustomerRepositoryDep = Annotated[SQLAlchemyCustomerRepository, Depends(get_customer_repository)]


def get_customer_auth_service(
    customer_repository: Annotated[SQLAlchemyCustomerRepository, Depends(get_customer_repository)],
    refresh_tokens: CustomerRefreshStore,
) -> CustomerAuthService:
    return CustomerAuthService(customer_repository, refresh_tokens)


CustomerAuthServiceDep = Annotated[CustomerAuthService, Depends(get_customer_auth_service)]


def get_activity_log_repository(session: DbSession) -> SQLAlchemyActivityLogRepository:
    return SQLAlchemyActivityLogRepository(session)


def get_activity_log_service(
    repository: Annotated[SQLAlchemyActivityLogRepository, Depends(get_activity_log_repository)],
) -> ActivityLogService:
    return ActivityLogService(repository)


ActivityLogServiceDep = Annotated[ActivityLogService, Depends(get_activity_log_service)]


def get_product_repository(session: DbSession) -> SQLAlchemyProductRepository:
    return SQLAlchemyProductRepository(session)


def get_category_repository(session: DbSession) -> SQLAlchemyCategoryRepository:
    return SQLAlchemyCategoryRepository(session)


def get_coupon_repository(session: DbSession) -> SQLAlchemyCouponRepository:
    return SQLAlchemyCouponRepository(session)


def get_order_repository(
    session: DbSession,
    coupon_repository: Annotated[SQLAlchemyCouponRepository, Depends(get_coupon_repository)],
) -> SQLAlchemyOrderRepository:
    """
    `coupon_repository` здесь получает ТОТ ЖЕ `session`, что и сам
    `OrderRepository` (FastAPI кэширует `Depends(get_db)` в рамках одного
    запроса) — это то, что позволяет списанию остатка, инкременту счётчика
    купона и созданию заказа коммититься одной атомарной транзакцией
    (волна 1, п.1.2/1.3 техаудита от 2026-07-06).

    2026-08-11: определена ВЫШЕ по файлу, чем раньше (была рядом с
    get_order_service) — понадобилась в get_product_service ниже
    ("также покупают с этим"), а Depends(...) резолвит имя функции в
    момент ОПРЕДЕЛЕНИЯ содержащей функции, не вызова — если бы
    get_order_repository была объявлена ниже get_product_service,
    получили бы NameError при загрузке модуля.
    """
    return SQLAlchemyOrderRepository(session, coupon_repository=coupon_repository)


def get_product_service(
    product_repository: Annotated[SQLAlchemyProductRepository, Depends(get_product_repository)],
    category_repository: Annotated[SQLAlchemyCategoryRepository, Depends(get_category_repository)],
    activity_log: ActivityLogServiceDep,
    order_repository: Annotated[SQLAlchemyOrderRepository, Depends(get_order_repository)],
) -> ProductService:
    return ProductService(product_repository, category_repository, activity_log, order_repository)


def get_category_service(
    category_repository: Annotated[SQLAlchemyCategoryRepository, Depends(get_category_repository)],
    product_repository: Annotated[SQLAlchemyProductRepository, Depends(get_product_repository)],
    activity_log: ActivityLogServiceDep,
) -> CategoryService:
    return CategoryService(category_repository, product_repository, activity_log)


ProductServiceDep = Annotated[ProductService, Depends(get_product_service)]
CategoryServiceDep = Annotated[CategoryService, Depends(get_category_service)]


# --- Read-only путь через реплику (волна 3, п.C.2 техаудита от 2026-07-06) --
# Используется ТОЛЬКО в публичных read-эндпоинтах каталога (GET /products,
# GET /products/{slug}, GET /categories) — вызывающий код обязан вызывать на
# этих экземплярах только read-методы (list_filtered/get_by_slug/list_public
# и т.п.), НЕ create/update/delete: сессия физически привязана к реплике
# (ReadDbSession), а не к основной БД. На настоящей Postgres-реплике запись
# туда завершится ошибкой на уровне БД — дополнительная защита, а не только
# соглашение по коду.


def get_product_repository_readonly(session: ReadDbSession) -> SQLAlchemyProductRepository:
    return SQLAlchemyProductRepository(session)


def get_category_repository_readonly(session: ReadDbSession) -> SQLAlchemyCategoryRepository:
    return SQLAlchemyCategoryRepository(session)


def get_coupon_repository_readonly(session: ReadDbSession) -> SQLAlchemyCouponRepository:
    return SQLAlchemyCouponRepository(session)


def get_order_repository_readonly(
    session: ReadDbSession,
    coupon_repository: Annotated[
        SQLAlchemyCouponRepository, Depends(get_coupon_repository_readonly)
    ],
) -> SQLAlchemyOrderRepository:
    """
    2026-08-11: только для чтения (find_co_purchased_product_ids — "также
    покупают с этим", вызывается из GET /products/{id}/also-bought,
    публичный высокотрафиковый путь). НЕ использовать для create/update —
    сессия физически на реплике, см. комментарий выше про read-only путь.
    """
    return SQLAlchemyOrderRepository(session, coupon_repository=coupon_repository)


def get_product_service_readonly(
    product_repository: Annotated[
        SQLAlchemyProductRepository, Depends(get_product_repository_readonly)
    ],
    category_repository: Annotated[
        SQLAlchemyCategoryRepository, Depends(get_category_repository_readonly)
    ],
    activity_log: ActivityLogServiceDep,
    order_repository: Annotated[SQLAlchemyOrderRepository, Depends(get_order_repository_readonly)],
) -> ProductService:
    return ProductService(product_repository, category_repository, activity_log, order_repository)


def get_category_service_readonly(
    category_repository: Annotated[
        SQLAlchemyCategoryRepository, Depends(get_category_repository_readonly)
    ],
    product_repository: Annotated[
        SQLAlchemyProductRepository, Depends(get_product_repository_readonly)
    ],
    activity_log: ActivityLogServiceDep,
) -> CategoryService:
    return CategoryService(category_repository, product_repository, activity_log)


ProductServiceReadonlyDep = Annotated[ProductService, Depends(get_product_service_readonly)]
CategoryServiceReadonlyDep = Annotated[CategoryService, Depends(get_category_service_readonly)]


def get_employee_service(
    employee_repository: Annotated[SQLAlchemyEmployeeRepository, Depends(get_employee_repository)],
    activity_log: ActivityLogServiceDep,
) -> EmployeeService:
    return EmployeeService(employee_repository, activity_log)


EmployeeServiceDep = Annotated[EmployeeService, Depends(get_employee_service)]


def get_coupon_service(
    coupon_repository: Annotated[SQLAlchemyCouponRepository, Depends(get_coupon_repository)],
) -> DiscountService:
    return DiscountService(coupon_repository)


CouponServiceDep = Annotated[DiscountService, Depends(get_coupon_service)]


def get_order_service(
    order_repository: Annotated[SQLAlchemyOrderRepository, Depends(get_order_repository)],
    customer_repository: Annotated[SQLAlchemyCustomerRepository, Depends(get_customer_repository)],
    # 23.08.2026, найдено при аудите: алерт "мало на складе" для расхода
    # остатка ЗАКАЗАМИ (не только ручной правкой в админке) — см. докстринг
    # OrderService.create() и WORSENING_STOCK_TRANSITIONS в app/domain/enums.py.
    product_repository: Annotated[SQLAlchemyProductRepository, Depends(get_product_repository)],
    activity_log: ActivityLogServiceDep,
) -> OrderService:
    return OrderService(order_repository, customer_repository, product_repository, activity_log)


OrderServiceDep = Annotated[OrderService, Depends(get_order_service)]


def get_review_repository(session: DbSession) -> SQLAlchemyReviewRepository:
    return SQLAlchemyReviewRepository(session)


def get_review_service(
    review_repository: Annotated[SQLAlchemyReviewRepository, Depends(get_review_repository)],
    activity_log: ActivityLogServiceDep,
) -> ReviewService:
    return ReviewService(review_repository, activity_log)


ReviewServiceDep = Annotated[ReviewService, Depends(get_review_service)]


def get_favorite_repository(session: DbSession) -> SQLAlchemyFavoriteRepository:
    return SQLAlchemyFavoriteRepository(session)


def get_favorite_service(
    favorite_repository: Annotated[SQLAlchemyFavoriteRepository, Depends(get_favorite_repository)],
) -> FavoriteService:
    return FavoriteService(favorite_repository)


FavoriteServiceDep = Annotated[FavoriteService, Depends(get_favorite_service)]


def get_store_repository(session: DbSession) -> SQLAlchemyStoreRepository:
    return SQLAlchemyStoreRepository(session)


def get_store_service(
    store_repository: Annotated[SQLAlchemyStoreRepository, Depends(get_store_repository)],
    activity_log: ActivityLogServiceDep,
) -> StoreService:
    return StoreService(store_repository, activity_log)


StoreServiceDep = Annotated[StoreService, Depends(get_store_service)]


def get_sales_record_repository(session: DbSession) -> SQLAlchemySalesRecordRepository:
    return SQLAlchemySalesRecordRepository(session)


def get_sales_record_service(
    sales_record_repository: Annotated[
        SQLAlchemySalesRecordRepository, Depends(get_sales_record_repository)
    ],
    product_service: ProductServiceDep,
) -> SalesRecordService:
    return SalesRecordService(sales_record_repository, product_service)


SalesRecordServiceDep = Annotated[SalesRecordService, Depends(get_sales_record_service)]


def get_holiday_repository(session: DbSession) -> SQLAlchemyHolidayRepository:
    return SQLAlchemyHolidayRepository(session)


def get_holiday_service(
    holiday_repository: Annotated[SQLAlchemyHolidayRepository, Depends(get_holiday_repository)],
    activity_log: ActivityLogServiceDep,
) -> HolidayService:
    return HolidayService(holiday_repository, activity_log)


HolidayServiceDep = Annotated[HolidayService, Depends(get_holiday_service)]


def get_discount_campaign_repository(session: DbSession) -> SQLAlchemyDiscountCampaignRepository:
    return SQLAlchemyDiscountCampaignRepository(session)


def get_discount_campaign_service(
    discount_repository: Annotated[
        SQLAlchemyDiscountCampaignRepository, Depends(get_discount_campaign_repository)
    ],
    product_repository: Annotated[SQLAlchemyProductRepository, Depends(get_product_repository)],
    # 22.08.2026: снятие ограничения "только product_id" — резолвинг
    # названия категории для DiscountDTO.category_name + поиск товаров
    # категории при apply/revert в reconcile_due_discounts().
    category_repository: Annotated[SQLAlchemyCategoryRepository, Depends(get_category_repository)],
    activity_log: ActivityLogServiceDep,
) -> DiscountCampaignService:
    return DiscountCampaignService(
        discount_repository, product_repository, category_repository, activity_log
    )


DiscountCampaignServiceDep = Annotated[
    DiscountCampaignService, Depends(get_discount_campaign_service)
]


def get_site_theme_repository(session: DbSession) -> SQLAlchemySiteThemeRepository:
    return SQLAlchemySiteThemeRepository(session)


def get_site_theme_service(
    site_theme_repository: Annotated[
        SQLAlchemySiteThemeRepository, Depends(get_site_theme_repository)
    ],
    holiday_repository: Annotated[SQLAlchemyHolidayRepository, Depends(get_holiday_repository)],
    activity_log: ActivityLogServiceDep,
) -> SiteThemeService:
    return SiteThemeService(site_theme_repository, holiday_repository, activity_log)


SiteThemeServiceDep = Annotated[SiteThemeService, Depends(get_site_theme_service)]


def get_image_storage() -> IImageStorage:
    """
    Волна 2, п.2.2 техаудита от 2026-07-06: переключатель реализации
    `IImageStorage` по настройке, без изменений в `ImageUploadService`
    или роутере — ради этого интерфейс и существует.
    """
    if settings.IMAGE_STORAGE_BACKEND == "s3":
        return S3ImageStorage()
    return LocalDiskImageStorage()


def get_image_upload_service(
    storage: Annotated[IImageStorage, Depends(get_image_storage)],
) -> ImageUploadService:
    return ImageUploadService(storage)


ImageUploadServiceDep = Annotated[ImageUploadService, Depends(get_image_upload_service)]


# --- Текущий пользователь (RBAC) --------------------------------------------


@dataclass(frozen=True, kw_only=True)
class CurrentUser:
    """
    То, что видят защищённые роуты — построено напрямую из claims access-
    токена, БЕЗ похода в БД на каждый запрос (см. обоснование в
    app/core/security.py: требование 8, горизонтальное масштабирование).
    """

    id: uuid.UUID
    full_name: str
    role: RoleName
    is_owner: bool
    permissions: list[Permission]
    store_id: uuid.UUID | None

    def has_permission(self, permission: Permission) -> bool:
        """Зеркало domain `has_permission` (app/domain/entities/employee.py)."""
        if self.is_owner:
            return True
        return permission in self.permissions


class _ForbiddenHTTPBearer(HTTPBearer):
    """
    2026-07-31: начиная с некоторой версии FastAPI (апгрейд понадобился,
    чтобы поставить starlette>=1.3.1 и закрыть 8 CVE, найденных pip-audit —
    см. комментарий в requirements.txt), HTTPBearer(auto_error=True) стал по
    умолчанию отдавать 401 вместо 403 при отсутствующем/невалидном
    Authorization — более RFC-корректно, но это МЕНЯЕТ контракт API, на
    который уже завязан весь тестовый набор (и, возможно, фронтенд).
    Апгрейд зависимости ради безопасности не должен молча ломать контракт —
    поэтому старое поведение (403) сохранено явно, а не оставлено на
    усмотрение библиотеки.
    """

    def make_not_authenticated_error(self) -> HTTPException:
        return HTTPException(status_code=403, detail="Not authenticated")


_bearer_scheme = _ForbiddenHTTPBearer(auto_error=True, description="Access-токен: `Bearer <token>`")


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(_bearer_scheme)],
) -> CurrentUser:
    payload: AccessTokenPayload = decode_access_token(credentials.credentials)
    return CurrentUser(
        id=payload.employee_id,
        full_name=payload.full_name,
        role=payload.role,
        is_owner=payload.is_owner,
        permissions=payload.permissions,
        store_id=payload.store_id,
    )


CurrentUserDep = Annotated[CurrentUser, Depends(get_current_user)]


# --- Текущий покупатель (2026-07, вход через Google) ------------------------


@dataclass(frozen=True, kw_only=True)
class CurrentCustomer:
    """
    Аналог CurrentUser выше, но для покупателей — нет role/permissions/
    store_id, потому что у покупателя их нет. Построено из claims
    customer-access-токена, без похода в БД (та же причина, что и у
    CurrentUser — требование 8, горизонтальное масштабирование).
    """

    id: uuid.UUID
    full_name: str
    email: str


async def get_current_customer(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(_bearer_scheme)],
) -> CurrentCustomer:
    payload = decode_customer_access_token(credentials.credentials)
    return CurrentCustomer(id=payload.customer_id, full_name=payload.full_name, email=payload.email)


CurrentCustomerDep = Annotated[CurrentCustomer, Depends(get_current_customer)]

_optional_bearer_scheme = HTTPBearer(
    auto_error=False, description="Access-токен покупателя, необязательно"
)


async def get_optional_current_customer(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_optional_bearer_scheme)],
) -> CurrentCustomer | None:
    """
    2026-07: для `POST /orders` — чекаут доступен и гостю, и вошедшему
    покупателю. Если токена нет ИЛИ он невалиден/истёк — просто None (заказ
    оформляется как гостевой), а не 401: попытка оформить заказ не должна
    падать из-за истёкшей сессии, гостевой путь всегда должен работать.
    """
    if credentials is None:
        return None
    try:
        payload = decode_customer_access_token(credentials.credentials)
    except UnauthorizedError:
        return None
    return CurrentCustomer(id=payload.customer_id, full_name=payload.full_name, email=payload.email)


OptionalCurrentCustomerDep = Annotated[
    CurrentCustomer | None, Depends(get_optional_current_customer)
]


def require_permission(
    permission: Permission,
) -> Callable[[CurrentUser], Coroutine[Any, Any, CurrentUser]]:
    """
    Фабрика зависимостей RBAC: `Depends(require_permission(Permission.PRODUCTS_MANAGE))`.
    Owner проходит всегда (зеркало domain `has_permission`); иначе требуется
    конкретное право в `permissions` access-токена.
    """

    async def _checker(current_user: CurrentUserDep) -> CurrentUser:
        if not current_user.has_permission(permission):
            raise ForbiddenError(f"Недостаточно прав: требуется '{permission.value}'")
        return current_user

    return _checker


def require_any_permission(
    *permissions: Permission,
) -> Callable[[CurrentUser], Coroutine[Any, Any, CurrentUser]]:
    """
    Как `require_permission`, но достаточно ЛЮБОГО из перечисленных прав (owner проходит всегда).
    Нужна там, где один и тот же эндпоинт обслуживает разные разделы админки — например,
    загрузка фото (`/images/upload`) нужна и форме товара, и форме категории.
    """

    async def _checker(current_user: CurrentUserDep) -> CurrentUser:
        if not any(current_user.has_permission(p) for p in permissions):
            needed = "', '".join(p.value for p in permissions)
            raise ForbiddenError(f"Недостаточно прав: требуется одно из '{needed}'")
        return current_user

    return _checker


async def require_owner(current_user: CurrentUserDep) -> CurrentUser:
    """
    Зависимость для действий, доступных ИСКЛЮЧИТЕЛЬНО владельцу — например,
    назначение/изменение сотрудника с role=owner. Ни один Permission не
    должен давать такой доступ обычным правом: обладание конкретным
    permission (даже EMPLOYEES_MANAGE) — это делегируемое операционное
    право, а владение аккаунтом-владельцем — статус, который не должен
    делегироваться через RBAC-права вообще.
    """
    if not current_user.is_owner:
        raise ForbiddenError("Это действие доступно только владельцу")
    return current_user
