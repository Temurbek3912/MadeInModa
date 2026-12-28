"""
Точка входа FastAPI-приложения.

Архитектурные решения этого файла:
- `create_app()` — фабрика, а не глобальный объект сразу — упрощает тесты
  (можно создавать отдельный app на тестовый набор настроек).
- Глобальные exception handlers переводят ЛЮБУЮ ошибку (доменную, HTTP,
  валидацию запроса, непредвиденную) в единый формат:
      {"error": {"code": ..., "message": ..., "details": ...}}
  Это требование проекта — фронтенд должен уметь парсить ошибки одинаково
  независимо от эндпоинта.
- OpenAPI/Swagger включены по умолчанию (/docs, /redoc, /openapi.json) —
  требование полной документации API.
- Бизнес-роуты подключены с префиксом settings.API_V1_PREFIX (/api/v1) —
  требование версионирования.
"""

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.gzip import GZipMiddleware
from starlette.responses import Response
from starlette.types import ASGIApp, Receive, Scope, Send
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.exceptions import AppError
from app.core.logging_config import configure_logging, init_sentry, logger
from app.core.rate_limit import limiter
from app.db.base import AsyncSessionLocal

# 2026-08-11: интервал фоновой сверки плановых скидок (см.
# DiscountCampaignService.reconcile_due_discounts). Для темпа обычного
# магазина (акции живут днями/неделями, не секундами) 5 минут — более чем
# достаточная точность; `GET /discounts` в админке дополнительно сверяет
# "на лету" при каждом заходе (см. discount_campaigns.py) — админ никогда
# не видит устаревшее appliedAt, даже если ждать полный интервал лень.
DISCOUNT_RECONCILE_INTERVAL_SECONDS = 300


async def _discount_reconciliation_loop() -> None:
    """
    Единственный "фоновый воркер" в проекте — простой asyncio-цикл в
    lifespan, не Celery/APScheduler: до скидок на срок в проекте не было
    ни одного, ни другого, заводить новую тяжёлую зависимость (+ брокер
    задач) ради одной периодической операции не стоило. Собирает
    зависимости вручную (не через FastAPI DI — вне HTTP-запроса её
    попросту нет), свежая DB-сессия на каждую итерацию (не держим
    соединение открытым простаивающим все 5 минут). Ошибка одной итерации
    логируется и не убивает цикл — следующая попытка всё равно случится
    через тот же интервал.
    """
    # Локальные импорты — чтобы не тянуть весь repository/service граф в
    # module-level импорты main.py (он и так самый "верхний" модуль
    # приложения, лишние импорты здесь усложняют граф зависимостей).
    from app.repositories.sqlalchemy.activity_log_repository import SQLAlchemyActivityLogRepository
    from app.repositories.sqlalchemy.category_repository import SQLAlchemyCategoryRepository
    from app.repositories.sqlalchemy.discount_campaign_repository import (
        SQLAlchemyDiscountCampaignRepository,
    )
    from app.repositories.sqlalchemy.product_repository import SQLAlchemyProductRepository
    from app.services.activity_log_service import ActivityLogService
    from app.services.discount_campaign_service import DiscountCampaignService

    while True:
        try:
            async with AsyncSessionLocal() as session:
                service = DiscountCampaignService(
                    SQLAlchemyDiscountCampaignRepository(session),
                    SQLAlchemyProductRepository(session),
                    # 23.08.2026: ИСПРАВЛЕНИЕ — конструктор DiscountCampaignService
                    # стал 4-аргументным после патча "скидки на категорию"
                    # (см. changelog/2026-08-22-23-telegram-frontend-discounts-audit.md), но это
                    # РУЧНОЕ создание сервиса (не через FastAPI DI/deps.py) не
                    # было обновлено вместе с ним. БЕЗ этой правки —
                    # ActivityLogService(...) передавался бы позиционно на
                    # место category_repository, а activity_log остался бы не
                    # заполнен → TypeError на КАЖДОЙ итерации цикла, пойманный
                    # `except Exception` ниже — то есть плановые скидки
                    # вообще никогда не применялись/не откатывались бы
                    # автоматически, молча, только запись в лог раз в 5 минут.
                    SQLAlchemyCategoryRepository(session),
                    ActivityLogService(SQLAlchemyActivityLogRepository(session)),
                )
                await service.reconcile_due_discounts()
        except Exception:
            logger.exception("Ошибка фоновой сверки плановых скидок (повтор по расписанию)")
        await asyncio.sleep(DISCOUNT_RECONCILE_INTERVAL_SECONDS)


@asynccontextmanager
async def _lifespan(app: FastAPI) -> AsyncIterator[None]:
    task = asyncio.create_task(_discount_reconciliation_loop())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


class _ApiGZipMiddleware:
    """Сжатие gzip только для ответов API (JSON) — не для /media.

    10.11.2026: ответы API раньше не сжимались вовсе (`Accept-Encoding: gzip` не менял
    размер): список из 40 товаров — около 16 КБ JSON, после сжатия около 3 КБ. Браузер ходит
    в backend напрямую (NEXT_PUBLIC_API_URL), прокси перед ним в docker-compose нет.
    Загруженные фото (JPEG/WebP в /media) уже сжаты — gzip на них только жёг бы CPU, поэтому
    middleware применяется лишь к путям под префиксом API. Ответы короче minimum_size
    не сжимаются.
    """

    def __init__(self, app: ASGIApp, api_prefix: str, minimum_size: int = 1024) -> None:
        self._app = app
        self._gzip = GZipMiddleware(app, minimum_size=minimum_size)
        self._api_prefix = api_prefix.rstrip("/") + "/"

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"].startswith(self._api_prefix):
            await self._gzip(scope, receive, send)
        else:
            await self._app(scope, receive, send)


class _ImmutableStaticFiles(StaticFiles):
    """Раздача /media с вечным кэшем.

    10.11.2026: имена загруженных файлов — `uuid4().hex` (см. image_upload_service.py), то
    есть содержимое по имени не меняется никогда. Раньше отдавались только ETag и
    Last-Modified без Cache-Control: браузер при каждом визите перепроверял каждое фото
    каталога (лишний round-trip на картинку — самый тяжёлый тип ресурсов на сайте).
    Удалённый файл — 404, как и раньше.
    """

    def file_response(self, *args: Any, **kwargs: Any) -> Response:
        response = super().file_response(*args, **kwargs)
        if response.status_code == 200:
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response


def create_app() -> FastAPI:
    # Волна 2, п.2.1 техаудита от 2026-07-06 — см. app/core/logging_config.py.
    # Первым делом, до создания FastAPI-приложения: если что-то упадёт при
    # старте (например, в одном из роутеров), это тоже должно попасть в лог
    # в правильном формате, а не в стандартный stderr необработанным traceback'ом.
    configure_logging()
    init_sentry()

    # Волна 3, п.A.3 техаудита от 2026-07-06: раньше документация API была
    # включена независимо от окружения — открытая карта всего API снижает
    # стоимость разведки для атакующего (не уязвимость сама по себе, но
    # стандартная рекомендация не раздавать её анонимно в production).
    # `docs_url=None` и т.п. полностью убирают роуты, а не просто скрывают
    # ссылку — `/openapi.json` напрямую тоже вернёт 404, не только `/docs`.
    docs_enabled = not settings.is_production
    app = FastAPI(
        title=settings.PROJECT_NAME,
        version=settings.VERSION,
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        openapi_url="/openapi.json" if docs_enabled else None,
        lifespan=_lifespan,
    )

    # Сжатие ответов API (см. _ApiGZipMiddleware). Добавляется ПЕРВЫМ — то есть оказывается
    # самым внутренним слоем, ближе всего к роутам. Это важно: SlowAPIMiddleware (ниже) —
    # BaseHTTPMiddleware, он превращает тело ответа в поток (more_body=True), а для потоковых
    # ответов Starlette gzip игнорирует minimum_size и жмёт даже 55-байтный /health.
    # Внутри ответ ещё целиком, и порог работает.
    app.add_middleware(_ApiGZipMiddleware, api_prefix=settings.API_V1_PREFIX)

    # Волна 3, п.A.2 техаудита: см. TRUSTED_PROXY_IPS в config.py. Без этого
    # `request.client.host` (используемый rate limiting'ом) за реальным
    # балансировщиком — это IP самого балансировщика, а не клиента. НЕ
    # добавляется вовсе, если TRUSTED_PROXY_IPS пуст (secure by default) —
    # доверять X-Forwarded-For от кого угодно нельзя.
    if settings.trusted_proxy_ips_list:
        app.add_middleware(ProxyHeadersMiddleware, trusted_hosts=settings.trusted_proxy_ips_list)

    if settings.cors_origins_list:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins_list,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    # Rate limiting (волна 1, п.1.4 техаудита от 2026-07-06) — см.
    # app/core/rate_limit.py для обоснования выбора Redis-бэкенда и
    # динамических лимитов.
    app.state.limiter = limiter
    app.add_middleware(SlowAPIMiddleware)

    _register_exception_handlers(app)

    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    # Раздача загруженных изображений с локального диска (см.
    # app/repositories/filesystem/image_storage.py). При переключении на
    # S3/Cloudinary этот mount становится не нужен — файлы отдаются напрямую
    # с объектного хранилища/CDN, URL уже указывает туда.
    Path(settings.MEDIA_ROOT).mkdir(parents=True, exist_ok=True)
    app.mount("/media", _ImmutableStaticFiles(directory=settings.MEDIA_ROOT), name="media")

    return app


def _error_response(
    status_code: int, code: str, message: str, details: object = None
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message, "details": details}},
    )


def _register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
        return _error_response(exc.status_code, exc.code, exc.message, exc.details)

    @app.exception_handler(RateLimitExceeded)
    async def rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
        # slowapi поднимает своё собственное исключение (не AppError) —
        # приводим к тому же единому формату ошибок, что и весь остальной API.
        return _error_response(
            429,
            "rate_limited",
            "Слишком много запросов. Повторите попытку позже.",
            details={"limit": str(exc.detail)},
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return _error_response(exc.status_code, "http_error", str(exc.detail))

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        # 2026-08-11: найдено при добавлении первого в проекте кастомного
        # `@model_validator`, поднимающего голый `ValueError`
        # (SiteThemeUpdateInput) — Pydantic v2 кладёт САМ объект исключения
        # в errors()[i]['ctx']['error'] (не строку), а `JSONResponse` внутри
        # использует обычный `json.dumps`, который не умеет сериализовать
        # произвольные исключения — падал с `TypeError` ДО того, как успевал
        # отдать 422 клиенту (то есть валидатор ловил ошибку правильно, но
        # сам ответ об этом никогда не долетал). `jsonable_encoder` — то же,
        # что использует дефолтный обработчик FastAPI/Starlette под капотом,
        # и корректно сводит объект исключения к сериализуемому виду; человекочитаемое
        # сообщение всё равно приходит через `msg` у каждой ошибки, не через `ctx`.
        return _error_response(
            422,
            "validation_error",
            "Ошибка валидации входных данных",
            details=jsonable_encoder(exc.errors()),
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        """
        Волна 2, п.2.1 техаудита от 2026-07-06.

        БЫЛО: `except Exception: return 500` — ни строки в лог, отладка
        сбоя в проде была бы возможна только "методом угадывания".
        СТАЛО: полный traceback — в структурированный (JSON вне local) лог
        + в Sentry (если задан `SENTRY_DSN`, иначе no-op, см.
        `app/core/logging_config.py`). Текст ответа клиенту НЕ меняется —
        детали реализации по-прежнему не раскрываются.
        """
        logger.exception(
            "unhandled_exception",
            extra={"path": request.url.path, "method": request.method},
        )
        try:
            import sentry_sdk

            sentry_sdk.capture_exception(exc)
        except ImportError:
            pass  # sentry-sdk не установлен и SENTRY_DSN не задан — ожидаемо для dev/тестов
        return _error_response(500, "internal_error", "Внутренняя ошибка сервера")


app = create_app()
