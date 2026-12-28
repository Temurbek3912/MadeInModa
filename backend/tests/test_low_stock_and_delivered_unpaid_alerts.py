"""
22.08.2026, по делегированию владельца (п.3 changelog'а от 21.08,
"думай сам"): два новых admin-уведомления сверх "новый заказ" —
товар заканчивается на складе, заказ доставлен без отметки об оплате.

Оба уведомления идут в тот же staff-бот/чат, что и "новый заказ"
(STAFF_TELEGRAM_BOT_TOKEN/STAFF_TELEGRAM_CHAT_ID) — здесь, как и в
test_orders.py::test_dispatch_notification_not_enqueued_for_guest_order,
проверяем факт постановки задачи в очередь (`task_queue.count`), а не
реальную отправку в Telegram (для этого нет токенов в CI, см. докстринг
notifications.py).
"""

import httpx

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
                "stock": 10,
            },
        ],
    }


async def _setup_product(client: httpx.AsyncClient, owner_auth: dict) -> dict:
    cat_resp = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)
    cat_id = cat_resp.json()["id"]
    prod_resp = await client.post(
        "/api/v1/products?locale=ru", json=_product_body(cat_id), headers=owner_auth
    )
    return prod_resp.json()


async def test_stock_dropping_to_zero_enqueues_low_stock_alert(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Переход в out_of_stock — независимо от точного порога low_stock, это всегда 'хуже'."""
    from app.core.queue import task_queue

    prod = await _setup_product(client, owner_auth)
    variant_id = prod["variants"][0]["id"]  # stock=10, in_stock

    tasks_before = task_queue.count
    r = await client.patch(
        f"/api/v1/products/{prod['id']}/variants/{variant_id}/stock?locale=ru",
        json={"newStock": 0},
        headers=owner_auth,
    )
    assert r.status_code == 200
    updated_variant = next(v for v in r.json()["variants"] if v["id"] == variant_id)
    assert updated_variant["availability"] == "out_of_stock"
    assert task_queue.count == tasks_before + 1


async def test_stock_staying_in_stock_does_not_enqueue_alert(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Уменьшение остатка, но без перехода в худшую доступность — уведомление НЕ шлём."""
    from app.core.queue import task_queue

    prod = await _setup_product(client, owner_auth)
    variant_id = prod["variants"][0]["id"]  # stock=10, in_stock

    r = await client.patch(
        f"/api/v1/products/{prod['id']}/variants/{variant_id}/stock?locale=ru",
        json={"newStock": 9},
        headers=owner_auth,
    )
    assert r.status_code == 200
    updated_variant = next(v for v in r.json()["variants"] if v["id"] == variant_id)
    if updated_variant["availability"] != "in_stock":
        return  # порог low_stock оказался выше 9 — этот сценарий здесь не проверяем

    tasks_before = task_queue.count
    r2 = await client.patch(
        f"/api/v1/products/{prod['id']}/variants/{variant_id}/stock?locale=ru",
        json={"newStock": 8},
        headers=owner_auth,
    )
    assert r2.status_code == 200
    assert task_queue.count == tasks_before


async def test_order_delivered_unpaid_enqueues_alert(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    from app.core.queue import task_queue

    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    order_resp = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        },
    )
    order_id = order_resp.json()["id"]
    assert order_resp.json()["paymentStatus"] == "unpaid"

    for status in ["confirmed", "processing", "ready"]:
        r = await client.patch(
            f"/api/v1/orders/{order_id}/status", json={"status": status}, headers=owner_auth
        )
        assert r.status_code == 200

    tasks_before = task_queue.count
    r = await client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "delivered"}, headers=owner_auth
    )
    assert r.status_code == 200
    assert r.json()["paymentStatus"] == "unpaid"
    assert task_queue.count == tasks_before + 1


async def test_order_delivered_already_paid_does_not_enqueue_alert(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    from app.core.queue import task_queue

    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    order_resp = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        },
    )
    order_id = order_resp.json()["id"]

    await client.patch(f"/api/v1/orders/{order_id}/mark-paid", headers=owner_auth)
    for status in ["confirmed", "processing", "ready"]:
        await client.patch(
            f"/api/v1/orders/{order_id}/status", json={"status": status}, headers=owner_auth
        )

    tasks_before = task_queue.count
    r = await client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "delivered"}, headers=owner_auth
    )
    assert r.status_code == 200
    assert r.json()["paymentStatus"] == "paid"
    assert task_queue.count == tasks_before
