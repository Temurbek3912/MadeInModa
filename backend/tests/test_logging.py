"""
Структурированное логирование (волна 2, п.2.1 техаудита от 2026-07-06).

Использует `caplog` (встроенная фикстура pytest) — проверяет, что нужные
события реально попадают в лог с правильным логгером/уровнем, а не сам
формат вывода (JSON-форматирование — деталь `_JsonFormatter`, тестируется
отдельно ниже юнит-тестом на сам форматтер).
"""

import logging

import httpx

from app.core.logging_config import _JsonFormatter


def test_json_formatter_produces_valid_json_with_extra_fields() -> None:
    import json

    record = logging.LogRecord(
        name="app.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="something_happened",
        args=(),
        exc_info=None,
    )
    record.order_number = "#42"  # аналог extra={"order_number": "#42"}

    formatted = _JsonFormatter().format(record)
    parsed = json.loads(formatted)

    assert parsed["message"] == "something_happened"
    assert parsed["level"] == "INFO"
    assert parsed["logger"] == "app.test"
    assert parsed["order_number"] == "#42"
    assert "timestamp" in parsed


def test_json_formatter_includes_traceback_on_exception() -> None:
    try:
        raise ValueError("boom")
    except ValueError:
        import sys

        record = logging.LogRecord(
            name="app.test",
            level=logging.ERROR,
            pathname=__file__,
            lineno=1,
            msg="unhandled_exception",
            args=(),
            exc_info=sys.exc_info(),
        )
        import json

        parsed = json.loads(_JsonFormatter().format(record))
        assert "ValueError: boom" in parsed["exception"]


async def test_failed_login_is_logged(client: httpx.AsyncClient, caplog) -> None:
    """Волна 2, п.2.1: неуспешные попытки входа логируются (без пароля в логе)."""
    with caplog.at_level(logging.WARNING, logger="app"):
        r = await client.post(
            "/api/v1/auth/login", json={"login": "nobody", "password": "whatever"}
        )
    assert r.status_code == 401
    assert any(rec.message == "employee_login_failed" for rec in caplog.records)
    # пароль ни при каких обстоятельствах не должен попасть в лог
    assert not any("whatever" in rec.message for rec in caplog.records)


async def test_order_creation_is_logged(
    client: httpx.AsyncClient, owner_auth: dict, caplog
) -> None:
    """Волна 2, п.2.1: создание заказа — критичное бизнес-событие, логируется."""
    cat_resp = await client.post(
        "/api/v1/categories",
        json={
            "translations": [{"locale": "ru", "fields": {"name": "Обувь", "description": ""}}],
            "seo": [{"locale": "ru", "fields": {"metaTitle": "О", "metaDescription": "О"}}],
            "emoji": "👟",
            "colorFrom": "#000",
            "colorTo": "#fff",
        },
        headers=owner_auth,
    )
    cat_id = cat_resp.json()["id"]
    prod_resp = await client.post(
        "/api/v1/products?locale=ru",
        json={
            "translations": [{"locale": "ru", "fields": {"name": "Кроссовки", "description": ""}}],
            "seo": [{"locale": "ru", "fields": {"metaTitle": "К", "metaDescription": "К"}}],
            "brand": "Made in Moda",
            "categoryId": cat_id,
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
                    "stock": 10,
                }
            ],
        },
        headers=owner_auth,
    )
    prod = prod_resp.json()
    v1 = prod["variants"][0]["id"]

    with caplog.at_level(logging.INFO, logger="app"):
        r = await client.post(
            "/api/v1/orders",
            json={
                "customerName": "X",
                "customerPhone": "+998900000001",
                "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
            },
        )
    assert r.status_code == 201
    order_created_logs = [rec for rec in caplog.records if rec.message == "order_created"]
    assert len(order_created_logs) == 1
    assert order_created_logs[0].order_number == r.json()["orderNumber"]
