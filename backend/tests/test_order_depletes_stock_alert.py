"""
23.08.2026, найдено при аудите перед сдачей: остаток списывается атомарно
внутри IOrderRepository.create() (см. докстринг там, п.4) — в обход
ProductService.adjust_variant_stock(), поэтому алерт "мало на складе"
(test_low_stock_and_delivered_unpaid_alerts.py) не срабатывал для
заказов вообще, хотя оформление заказа — основной канал расхода остатка
в реальном магазине. Этот файл проверяет именно ЭТОТ путь.
"""

import httpx

from tests.test_products_categories import _make_category, _product_body


async def test_order_depleting_stock_to_zero_enqueues_low_stock_alert(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Тот же принцип, что и test_stock_dropping_to_zero_enqueues_low_stock_alert
    для ручной правки — здесь путь через оформление заказа."""
    from app.core.queue import task_queue

    category_id = await _make_category(client, owner_auth)
    prod = (
        await client.post(
            "/api/v1/products?locale=ru", json=_product_body(category_id), headers=owner_auth
        )
    ).json()
    variant_id = prod["variants"][0]["id"]

    # Сначала руками сводим остаток к 1 — следующий заказ на 1 шт. гарантированно
    # обнулит его (out_of_stock всегда "хуже", независимо от точного порога low_stock).
    await client.patch(
        f"/api/v1/products/{prod['id']}/variants/{variant_id}/stock?locale=ru",
        json={"newStock": 1},
        headers=owner_auth,
    )

    tasks_before = task_queue.count
    order_resp = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000002",
            "items": [{"productId": prod["id"], "variantId": variant_id, "quantity": 1}],
        },
    )
    assert order_resp.status_code == 201

    full = await client.get(f"/api/v1/products/{prod['id']}/full", headers=owner_auth)
    updated_variant = next(v for v in full.json()["variants"] if v["id"] == variant_id)
    assert updated_variant["stock"] == 0
    assert updated_variant["availability"] == "out_of_stock"

    # 2 новые задачи: подтверждение заказа (существующее поведение) + наш новый алерт.
    assert task_queue.count >= tasks_before + 2


async def test_order_not_depleting_stock_does_not_enqueue_low_stock_alert(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Заказ, после которого товар остаётся in_stock — без лишнего алерта
    (только подтверждение заказа)."""
    from app.core.queue import task_queue

    category_id = await _make_category(client, owner_auth)
    prod = (
        await client.post(
            "/api/v1/products?locale=ru", json=_product_body(category_id), headers=owner_auth
        )
    ).json()
    variant_id = prod["variants"][0]["id"]  # stock=10

    tasks_before = task_queue.count
    order_resp = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000003",
            "items": [{"productId": prod["id"], "variantId": variant_id, "quantity": 1}],
        },
    )
    assert order_resp.status_code == 201

    full = await client.get(f"/api/v1/products/{prod['id']}/full", headers=owner_auth)
    updated_variant = next(v for v in full.json()["variants"] if v["id"] == variant_id)
    if updated_variant["availability"] != "in_stock":
        # порог low_stock оказался выше 9 — сценарий здесь не проверяем
        # (см. аналог в другом файле)
        return

    # Ровно 1 новая задача — подтверждение заказа, без алерта о низком остатке.
    assert task_queue.count == tasks_before + 1
