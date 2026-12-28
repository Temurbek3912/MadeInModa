"""
Rate limiting (волна 1, п.1.4 техаудита от 2026-07-06).

БЫЛО: ограничения частоты запросов не было ни на одном эндпоинте — ни на
`/auth/login`/`/auth/owner-login`/`/auth/refresh`, ни на `POST /orders`,
`POST /reviews`. Argon2id (см. `app/core/security.py`) сам по себе
замедляет перебор пароля, но НЕ заменяет rate limiting: без него остаются
возможны подбор пароля сотрудника, спам гостевых заказов и накрутка
отзывов.

Хранилище счётчиков — Redis (тот же `REDIS_URL`, что уже используется для
refresh-токенов, Фаза D): лимиты общие между репликами API, а не
per-process — иначе rate limiting был бы бесполезен при нескольких
инстансах `api` за балансировщиком (см. `docker-compose.yml`).

Лимиты заданы КОЛЛБЭКАМИ (`lambda: settings.RATE_LIMIT_*`), а не голыми
строками — `slowapi`/`limits` вызывает их заново при каждом запросе, а не
один раз при регистрации роута. Это даёт тестам возможность подкрутить
конкретный лимит на лету (см. `test_rate_limiting.py`), не трогая лимиты
для всего остального тестового набора (`tests/conftest.py` держит их
достаточно высокими по умолчанию, чтобы обычные тестовые сценарии не
натыкались на 429 случайно).
"""

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings

limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=settings.REDIS_URL,
    enabled=settings.RATE_LIMIT_ENABLED,
)


def login_limit() -> str:
    return settings.RATE_LIMIT_LOGIN


def refresh_limit() -> str:
    return settings.RATE_LIMIT_REFRESH


def orders_limit() -> str:
    return settings.RATE_LIMIT_ORDERS


def reviews_limit() -> str:
    return settings.RATE_LIMIT_REVIEWS
