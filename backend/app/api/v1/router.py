"""
Сборщик роутеров API v1.

Версионирование (требование проекта): все бизнес-эндпоинты живут под
/api/v1/..., этот APIRouter подключается в app/main.py с этим префиксом.
Начиная с Фазы D/E сюда будут добавляться include_router() для auth,
products, categories, employees, orders и т.д.
"""

from fastapi import APIRouter, Response, status
from sqlalchemy import text

from app.api.v1.routers.activity_log import router as activity_log_router
from app.api.v1.routers.auth import router as auth_router
from app.api.v1.routers.categories import router as categories_router
from app.api.v1.routers.coupons import router as coupons_router
from app.api.v1.routers.customer_auth import router as customer_auth_router
from app.api.v1.routers.discount_campaigns import router as discount_campaigns_router
from app.api.v1.routers.employees import router as employees_router
from app.api.v1.routers.favorites import router as favorites_router
from app.api.v1.routers.holidays import router as holidays_router
from app.api.v1.routers.images import router as images_router
from app.api.v1.routers.orders import router as orders_router
from app.api.v1.routers.products import router as products_router
from app.api.v1.routers.reviews import router as reviews_router
from app.api.v1.routers.sales_records import router as sales_records_router
from app.api.v1.routers.site_theme import router as site_theme_router
from app.api.v1.routers.stores import router as stores_router
from app.api.v1.routers.telegram_webhook import router as telegram_webhook_router
from app.core.config import settings
from app.core.redis_client import get_redis_client
from app.db.base import AsyncSessionLocal

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(customer_auth_router)
api_router.include_router(products_router)
api_router.include_router(categories_router)
api_router.include_router(discount_campaigns_router)
api_router.include_router(holidays_router)
api_router.include_router(employees_router)
api_router.include_router(orders_router)
api_router.include_router(reviews_router)
api_router.include_router(favorites_router)
api_router.include_router(stores_router)
api_router.include_router(sales_records_router)
api_router.include_router(coupons_router)
api_router.include_router(activity_log_router)
api_router.include_router(images_router)
api_router.include_router(site_theme_router)
api_router.include_router(telegram_webhook_router)


@api_router.get("/health", tags=["system"], summary="Проверка живости процесса (liveness)")
async def health_check() -> dict[str, str]:
    """
    Лёгкая проверка живости процесса — намеренно НЕ обращается к БД/Redis.
    Отвечает, пока жив сам процесс приложения, независимо от состояния его
    зависимостей — это то, что должен проверять оркестратор для решения
    "перезапустить контейнер?" (readiness — другой вопрос, см. `/ready` ниже).
    """
    return {
        "status": "ok",
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
    }


@api_router.get(
    "/ready", tags=["system"], summary="Проверка готовности принимать трафик (readiness)"
)
async def readiness_check(response: Response) -> dict[str, object]:
    """
    Волна 2, п.2.4 техаудита от 2026-07-06.

    БЫЛО: единственный `/health` проверял только живость процесса — оркестратор
    (Kubernetes/Docker Swarm/балансировщик) не мог отличить "процесс жив, но
    БД/Redis недоступны" от "всё в порядке", и продолжал бы направлять трафик
    на реплику, которая не может обслужить ни один реальный запрос.

    СТАЛО: реально проверяет соединение с Postgres (`SELECT 1`) и Redis
    (`PING`) — по отдельности, чтобы в ответе было видно, какая именно
    зависимость недоступна. `503`, если хотя бы одна проверка не прошла —
    именно этот статус оркестраторы интерпретируют как "не готов, не
    направлять сюда трафik, но и не обязательно перезапускать".
    """
    checks: dict[str, str] = {}

    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        checks["database"] = "ok"
    except Exception as exc:  # noqa: BLE001 — любая ошибка соединения = "не готов"
        checks["database"] = f"unavailable: {exc}"

    try:
        await get_redis_client().ping()
        checks["redis"] = "ok"
    except Exception as exc:  # noqa: BLE001
        checks["redis"] = f"unavailable: {exc}"

    all_ok = all(v == "ok" for v in checks.values())
    response.status_code = status.HTTP_200_OK if all_ok else status.HTTP_503_SERVICE_UNAVAILABLE
    return {"status": "ready" if all_ok else "not_ready", "checks": checks}
