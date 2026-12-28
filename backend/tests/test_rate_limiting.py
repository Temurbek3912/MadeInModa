"""
Rate limiting (волна 1, п.1.4 техаудита от 2026-07-06).

Лимиты читаются динамически (`app/core/rate_limit.py`), поэтому здесь можно
временно занизить конкретный лимит через `monkeypatch.setattr(settings, ...)`
— это не влияет на остальной тестовый набор (`settings` — синглтон, но
`monkeypatch` откатывает изменение автоматически после теста), а обычные
лимиты по умолчанию достаточно высоки, чтобы не задевать другие тесты
(см. docstring `app/core/rate_limit.py`).
"""

import asyncio

import httpx

from app.core.config import settings


async def test_login_rate_limit_returns_429_when_exceeded(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "RATE_LIMIT_LOGIN", "2/minute")

    bodies = [{"login": "nobody", "password": "whatever"} for _ in range(3)]
    responses = [await client.post("/api/v1/auth/login", json=b) for b in bodies]

    # Первые 2 запроса — обычная бизнес-логика (401, логина не существует),
    # лимитер их пропускает. Третий — превышение лимита, 429 ДО того, как
    # запрос вообще дошёл до AuthService.
    assert [r.status_code for r in responses[:2]] == [401, 401]
    assert responses[2].status_code == 429
    body = responses[2].json()
    assert body["error"]["code"] == "rate_limited"


async def test_owner_login_rate_limit_returns_429_when_exceeded(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "RATE_LIMIT_LOGIN", "1/minute")

    r1 = await client.post(
        "/api/v1/auth/owner-login", json={"login": "nobody", "password": "whatever"}
    )
    r2 = await client.post(
        "/api/v1/auth/owner-login", json={"login": "nobody", "password": "whatever"}
    )
    assert r1.status_code == 401
    assert r2.status_code == 429


_CATEGORY_BODY = {
    "translations": [{"locale": "ru", "fields": {"name": "Обувь", "description": ""}}],
    "seo": [{"locale": "ru", "fields": {"metaTitle": "О", "metaDescription": "О"}}],
    "emoji": "👟",
    "colorFrom": "#000",
    "colorTo": "#fff",
}


def _product_body(category_id: str) -> dict:
    return {
        "translations": [{"locale": "ru", "fields": {"name": "Кроссовки", "description": ""}}],
        "seo": [{"locale": "ru", "fields": {"metaTitle": "К", "metaDescription": "К"}}],
        "brand": "Made in Moda",
        "categoryId": category_id,
        "basePrice": 500000,
        "status": "active",
        "isNew": False,
        "isFeatured": False,
        "season": "all",
        "images": [{"url": "https://x.com/1.jpg", "alt": "x"}],
        "variants": [
            {
                "size": "42",
                "colorName": "Черный",
                "colorHex": "#000000",
                "price": 500000,
                "stock": 100,
            }
        ],
    }


async def _setup_product(client: httpx.AsyncClient, owner_auth: dict) -> dict:
    cat_resp = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)
    cat_id = cat_resp.json()["id"]
    prod_resp = await client.post(
        "/api/v1/products?locale=ru", json=_product_body(cat_id), headers=owner_auth
    )
    return prod_resp.json()


async def test_orders_rate_limit_returns_429_when_exceeded(
    client: httpx.AsyncClient, owner_auth: dict, monkeypatch
) -> None:
    """
    Лимитер срабатывает НЕ на теле запроса, а на самом факте запроса к
    роуту — но проверить это можно только с валидным телом, иначе FastAPI
    отклоняет запрос 422-й валидацией ДО того, как декоратор
    `@limiter.limit()` вообще успевает выполниться (валидация тела —
    отдельная зависимость FastAPI, разрешается раньше кода эндпоинта).
    """
    monkeypatch.setattr(settings, "RATE_LIMIT_ORDERS", "2/minute")
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]

    def _order_body() -> dict:
        return {
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        }

    responses = [await client.post("/api/v1/orders", json=_order_body()) for _ in range(3)]
    assert [r.status_code for r in responses[:2]] == [201, 201]
    assert responses[2].status_code == 429
    assert responses[2].json()["error"]["code"] == "rate_limited"


async def test_requests_within_limit_are_not_rate_limited(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    """Убеждаемся, что лимитер не мешает обычному трафику в пределах лимита."""
    monkeypatch.setattr(settings, "RATE_LIMIT_LOGIN", "5/minute")

    responses = await asyncio.gather(
        *[
            client.post("/api/v1/auth/login", json={"login": "nobody", "password": "whatever"})
            for _ in range(3)
        ]
    )
    assert all(r.status_code == 401 for r in responses)
