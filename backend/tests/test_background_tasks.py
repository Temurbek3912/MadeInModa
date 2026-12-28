"""
Фоновая очередь задач (RQ) — волна 3, п.C.1 техаудита от 2026-07-06.

Redis-фикстура `_clean_state` (conftest.py) делает `flushdb()` перед КАЖДЫМ
тестом на той же БД (`REDIS_URL=redis://localhost:6379/15` в тестах) — это
автоматически очищает и очередь RQ между тестами, без отдельного кода
очистки здесь.
"""

import httpx

from app.core.config import settings
from app.core.queue import task_queue
from app.tasks.notifications import _mask_phone, send_order_confirmation


async def test_order_creation_enqueues_confirmation_task(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    assert task_queue.count == 0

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

    r = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [
                {
                    "productId": prod["id"],
                    "variantId": prod["variants"][0]["id"],
                    "quantity": 1,
                }
            ],
        },
    )
    assert r.status_code == 201

    assert task_queue.count == 1
    job = task_queue.jobs[0]
    assert job.func_name.endswith("send_order_confirmation")
    assert job.args[1] == r.json()["orderNumber"]


def test_mask_phone_keeps_only_last_four_digits() -> None:
    assert _mask_phone("+998901234567") == "*********4567"
    assert _mask_phone("123") == "***"


def test_send_order_confirmation_does_not_raise_without_telegram_configured(
    monkeypatch,
) -> None:
    """Пусто STAFF_TELEGRAM_BOT_TOKEN/CHAT_ID (дефолт в тестах) — только лог, без HTTP-вызова."""
    monkeypatch.setattr(settings, "STAFF_TELEGRAM_BOT_TOKEN", "")
    monkeypatch.setattr(settings, "STAFF_TELEGRAM_CHAT_ID", "")

    def _fail_if_called(*args, **kwargs):  # pragma: no cover - не должно вызваться
        raise AssertionError("httpx.post не должен вызываться без настроенного Telegram")

    monkeypatch.setattr(httpx, "post", _fail_if_called)

    send_order_confirmation(
        "order-1", "#42", "+998901234567", "Иван Иванов", 500000, "— Кроссовки (Чёрный, 42) × 1"
    )


def test_send_order_confirmation_calls_telegram_when_configured(monkeypatch) -> None:
    """2026-07, фаза 2 бэклога, п.7: реальный HTTP-вызов, когда токен/chat_id заданы."""
    monkeypatch.setattr(settings, "STAFF_TELEGRAM_BOT_TOKEN", "fake-token")
    monkeypatch.setattr(settings, "STAFF_TELEGRAM_CHAT_ID", "123456")

    captured: dict = {}

    class _FakeResponse:
        def raise_for_status(self) -> None:
            pass

    def _fake_post(url, json, timeout):
        captured["url"] = url
        captured["json"] = json
        captured["timeout"] = timeout
        return _FakeResponse()

    monkeypatch.setattr(httpx, "post", _fake_post)

    send_order_confirmation(
        "order-1", "#42", "+998901234567", "Иван Иванов", 500000, "— Кроссовки (Чёрный, 42) × 1"
    )

    assert captured["url"] == "https://api.telegram.org/botfake-token/sendMessage"
    assert captured["json"]["chat_id"] == "123456"
    assert "#42" in captured["json"]["text"]
    assert "Иван Иванов" in captured["json"]["text"]
    assert "Кроссовки" in captured["json"]["text"]


def test_send_order_confirmation_swallows_telegram_errors(monkeypatch) -> None:
    """Ошибка отправки в Telegram не должна ронять задачу — заказ уже создан."""
    monkeypatch.setattr(settings, "STAFF_TELEGRAM_BOT_TOKEN", "fake-token")
    monkeypatch.setattr(settings, "STAFF_TELEGRAM_CHAT_ID", "123456")

    def _fake_post(*args, **kwargs):
        raise httpx.ConnectError("boom")

    monkeypatch.setattr(httpx, "post", _fake_post)

    send_order_confirmation(
        "order-1", "#42", "+998901234567", "Иван Иванов", 500000, "— Кроссовки (Чёрный, 42) × 1"
    )
