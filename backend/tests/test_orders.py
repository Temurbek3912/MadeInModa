"""Order: гостевой чекаут, серверный резолвинг цены, граф переходов статуса, RBAC."""

import asyncio
import uuid
from datetime import UTC, datetime, timedelta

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
            {
                "size": "43",
                "colorName": "Черный",
                "colorHex": "#000000",
                "price": 520000,
                "stock": 5,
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


async def test_guest_checkout_succeeds_without_auth(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    prod = await _setup_product(client, owner_auth)
    v1, v2 = prod["variants"][0]["id"], prod["variants"][1]["id"]

    order_body = {
        "customerName": "Aziz Karimov",
        "customerPhone": "+998901234567",
        "items": [
            {"productId": prod["id"], "variantId": v1, "quantity": 2},
            {"productId": prod["id"], "variantId": v2, "quantity": 1},
        ],
        "comment": "Позвонить перед доставкой",
    }
    r = await client.post("/api/v1/orders", json=order_body)
    assert r.status_code == 201
    order = r.json()
    assert order["customerId"] is None

    assert order["orderNumber"].startswith("#")
    assert order["total"] == 2 * 500000 + 1 * 520000
    assert order["items"][0]["unitPrice"] == 500000
    assert order["items"][1]["unitPrice"] == 520000
    assert order["items"][0]["size"] == "42"
    assert order["status"] == "pending"
    assert order["discountAmount"] == 0


async def test_client_supplied_price_is_ignored(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]

    order_body = {
        "customerName": "Attacker",
        "customerPhone": "+998900000000",
        "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1, "unitPrice": 1}],
    }
    r = await client.post("/api/v1/orders", json=order_body)
    assert r.status_code == 201
    assert r.json()["items"][0]["unitPrice"] == 500000  # реальная цена, не 1


async def test_nonexistent_variant_rejected(client: httpx.AsyncClient, owner_auth: dict) -> None:
    prod = await _setup_product(client, owner_auth)
    order_body = {
        "customerName": "X",
        "customerPhone": "+998900000001",
        "items": [{"productId": prod["id"], "variantId": str(uuid.uuid4()), "quantity": 1}],
    }
    r = await client.post("/api/v1/orders", json=order_body)
    assert r.status_code == 404


async def test_mismatched_product_variant_pair_rejected(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    order_body = {
        "customerName": "X",
        "customerPhone": "+998900000001",
        "items": [{"productId": str(uuid.uuid4()), "variantId": v1, "quantity": 1}],
    }
    r = await client.post("/api/v1/orders", json=order_body)
    assert r.status_code == 422


async def test_seller_forbidden_from_viewing_orders(
    client: httpx.AsyncClient, seller_auth: dict
) -> None:
    r = await client.get("/api/v1/orders", headers=seller_auth)
    assert r.status_code == 403


async def test_new_order_defaults_to_unpaid_cash_on_delivery(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 1, п.1.5: явное решение по оплате отражено в ответе API."""
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    r = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        },
    )
    assert r.status_code == 201
    body = r.json()
    assert body["paymentMethod"] == "cash_on_delivery"
    assert body["paymentStatus"] == "unpaid"


async def test_owner_can_mark_order_as_paid(client: httpx.AsyncClient, owner_auth: dict) -> None:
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

    r = await client.patch(f"/api/v1/orders/{order_id}/mark-paid", headers=owner_auth)
    assert r.status_code == 200
    assert r.json()["paymentStatus"] == "paid"


async def test_marking_already_paid_order_rejected(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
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

    r1 = await client.patch(f"/api/v1/orders/{order_id}/mark-paid", headers=owner_auth)
    assert r1.status_code == 200

    r2 = await client.patch(f"/api/v1/orders/{order_id}/mark-paid", headers=owner_auth)
    assert r2.status_code == 409


async def test_manager_forbidden_from_marking_order_paid(
    client: httpx.AsyncClient, owner_auth: dict, manager_auth: dict
) -> None:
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

    r = await client.patch(f"/api/v1/orders/{order_id}/mark-paid", headers=manager_auth)
    assert r.status_code == 403


async def test_owner_can_mark_order_as_dispatched(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """2026-08-11, Telegram-интеграция: "передано в доставку" — отдельное от status поле."""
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
    assert order_resp.json()["dispatchedAt"] is None

    r = await client.patch(f"/api/v1/orders/{order_id}/mark-dispatched", headers=owner_auth)
    assert r.status_code == 200
    assert r.json()["dispatchedAt"] is not None
    # Статус заказа (этап выполнения) не связан с отметкой доставки — не должен меняться сам.
    assert r.json()["status"] == order_resp.json()["status"]


async def test_marking_already_dispatched_order_rejected(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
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

    r1 = await client.patch(f"/api/v1/orders/{order_id}/mark-dispatched", headers=owner_auth)
    assert r1.status_code == 200

    r2 = await client.patch(f"/api/v1/orders/{order_id}/mark-dispatched", headers=owner_auth)
    assert r2.status_code == 409


async def test_manager_forbidden_from_marking_order_dispatched(
    client: httpx.AsyncClient, owner_auth: dict, manager_auth: dict
) -> None:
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

    r = await client.patch(f"/api/v1/orders/{order_id}/mark-dispatched", headers=manager_auth)
    assert r.status_code == 403


async def test_dispatch_notification_not_enqueued_for_guest_order(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Гостевой заказ (без customer_id) — некому и некуда слать: задача в очередь не ставится."""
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
    assert order_resp.json()["customerId"] is None

    tasks_before = task_queue.count
    await client.patch(f"/api/v1/orders/{order_id}/mark-dispatched", headers=owner_auth)
    assert task_queue.count == tasks_before  # новых задач нет


async def test_guest_can_track_order_by_number_and_phone(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 2, п.2.3: гостевое отслеживание заказа без учётной записи."""
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    order_resp = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000099",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        },
    )
    order_number = order_resp.json()["orderNumber"]

    r = await client.get(
        "/api/v1/orders/track",
        params={"order_number": order_number, "phone": "+998900000099"},
    )
    assert r.status_code == 200
    assert r.json()["orderNumber"] == order_number


async def test_tracking_with_wrong_phone_returns_404_not_order_details(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    Волна 2, п.2.3: номер заказа один не должен раскрывать заказ — иначе
    последовательные номера позволили бы перебором смотреть чужие заказы.
    """
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    order_resp = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000099",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        },
    )
    order_number = order_resp.json()["orderNumber"]

    r = await client.get(
        "/api/v1/orders/track",
        params={"order_number": order_number, "phone": "+998900000000"},
    )
    assert r.status_code == 404


async def test_tracking_unknown_order_number_returns_404(client: httpx.AsyncClient) -> None:
    r = await client.get(
        "/api/v1/orders/track",
        params={"order_number": "#999999", "phone": "+998900000000"},
    )
    assert r.status_code == 404


async def test_order_error_message_localized_by_locale(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 2, п.2.5: сообщение об ошибке заказа переведено под locale запроса."""
    prod = await _setup_product(client, owner_auth)
    v2 = prod["variants"][1]["id"]  # stock=5

    def _out_of_stock_body() -> dict:
        return {
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v2, "quantity": 6}],
        }

    r_ru = await client.post("/api/v1/orders?locale=ru", json=_out_of_stock_body())
    r_en = await client.post("/api/v1/orders?locale=en", json=_out_of_stock_body())
    r_uz = await client.post("/api/v1/orders?locale=uz", json=_out_of_stock_body())

    assert r_ru.status_code == r_en.status_code == r_uz.status_code == 409
    msg_ru = r_ru.json()["error"]["message"]
    msg_en = r_en.json()["error"]["message"]
    msg_uz = r_uz.json()["error"]["message"]
    assert "Недостаточно" in msg_ru
    assert "Not enough stock" in msg_en
    assert "yetarli" in msg_uz
    # code остаётся машиночитаемым и НЕ зависит от локали
    assert r_ru.json()["error"]["code"] == "insufficient_stock"
    assert r_en.json()["error"]["code"] == "insufficient_stock"


async def test_order_tracking_not_found_message_localized(client: httpx.AsyncClient) -> None:
    r_ru = await client.get(
        "/api/v1/orders/track",
        params={"order_number": "#999999", "phone": "+998900000000", "locale": "ru"},
    )
    r_en = await client.get(
        "/api/v1/orders/track",
        params={"order_number": "#999999", "phone": "+998900000000", "locale": "en"},
    )
    assert r_ru.status_code == r_en.status_code == 404
    assert "не найден" in r_ru.json()["error"]["message"]
    assert "not found" in r_en.json()["error"]["message"]


async def test_manager_forbidden_from_managing_order_status(
    client: httpx.AsyncClient, owner_auth: dict, manager_auth: dict
) -> None:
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

    r = await client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "confirmed"}, headers=manager_auth
    )
    assert r.status_code == 403


async def test_full_valid_status_transition_graph(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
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

    for status in ["confirmed", "processing", "ready", "delivered"]:
        r = await client.patch(
            f"/api/v1/orders/{order_id}/status", json={"status": status}, headers=owner_auth
        )
        assert r.status_code == 200, f"transition to {status} failed: {r.text}"
        assert r.json()["status"] == status


async def test_ready_cannot_transition_to_cancelled(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Regression: fixed bug where domain ORDER_STATUS_FLOW wrongly allowed this."""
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

    for status in ["confirmed", "processing", "ready"]:
        await client.patch(
            f"/api/v1/orders/{order_id}/status", json={"status": status}, headers=owner_auth
        )

    r = await client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "cancelled"}, headers=owner_auth
    )
    assert r.status_code == 409


async def test_terminal_state_rejects_further_transitions(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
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

    for status in ["confirmed", "processing", "ready", "delivered"]:
        await client.patch(
            f"/api/v1/orders/{order_id}/status", json={"status": status}, headers=owner_auth
        )

    r = await client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "pending"}, headers=owner_auth
    )
    assert r.status_code == 409


async def test_skip_ahead_transition_rejected(client: httpx.AsyncClient, owner_auth: dict) -> None:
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

    r = await client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "delivered"}, headers=owner_auth
    )
    assert r.status_code == 409


async def test_parallel_orders_with_reversed_item_order_do_not_deadlock(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    Волна 3, п.A.1: два варианта с достаточным остатком, много параллельных
    заказов, при этом ПОЛОВИНА заказов перечисляет варианты в корзине в
    обратном порядке относительно другой половины — без сортировки по
    variant_id перед списанием остатка это теоретическое условие для
    deadlock (Postgres оборвал бы одну из транзакций 500-й, а не 201/409).
    """
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]  # stock=10
    v2 = prod["variants"][1]["id"]  # stock=5

    def _order_body(*, reversed_order: bool) -> dict:
        items = [
            {"productId": prod["id"], "variantId": v1, "quantity": 1},
            {"productId": prod["id"], "variantId": v2, "quantity": 1},
        ]
        if reversed_order:
            items = list(reversed(items))
        return {
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": items,
        }

    requests = [
        client.post("/api/v1/orders", json=_order_body(reversed_order=(i % 2 == 0)))
        for i in range(5)
    ]
    responses = await asyncio.gather(*requests)
    assert all(r.status_code in (201, 409) for r in responses)
    assert not any(r.status_code == 500 for r in responses)
    assert sum(1 for r in responses if r.status_code == 201) == 5  # остатка хватает на все 5


async def test_order_numbers_are_unique_across_orders(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    numbers = []
    for _ in range(3):
        r = await client.post(
            "/api/v1/orders",
            json={
                "customerName": "X",
                "customerPhone": "+998900000001",
                "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
            },
        )
        numbers.append(r.json()["orderNumber"])
    assert len(numbers) == len(set(numbers))


async def test_order_decrements_stock(client: httpx.AsyncClient, owner_auth: dict) -> None:
    """Волна 1, п.1.2: успешный заказ атомарно списывает остаток варианта."""
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]  # stock=10

    r = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 3}],
        },
    )
    assert r.status_code == 201

    r_admin = await client.get(f"/api/v1/products/{prod['slug']}?locale=ru")
    updated_variant = next(v for v in r_admin.json()["variants"] if v["id"] == v1)
    assert updated_variant["stock"] == 7
    assert updated_variant["availability"] == "in_stock"


async def test_order_rejected_when_out_of_stock(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 1, п.1.2: нельзя заказать больше, чем есть в наличии."""
    prod = await _setup_product(client, owner_auth)
    v2 = prod["variants"][1]["id"]  # stock=5

    r = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v2, "quantity": 6}],
        },
    )
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "insufficient_stock"

    # остаток не должен был измениться после отклонённого заказа
    r_check = await client.get(f"/api/v1/products/{prod['slug']}?locale=ru")
    updated_variant = next(v for v in r_check.json()["variants"] if v["id"] == v2)
    assert updated_variant["stock"] == 5


async def test_two_parallel_orders_for_last_unit_only_one_succeeds(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    Волна 1, п.1.2: два параллельных заказа за один и тот же последний
    остаток товара — ровно один должен пройти, второй обязан получить 409.
    """
    prod = await _setup_product(client, owner_auth)
    v2 = prod["variants"][1]["id"]  # stock=5

    def _order_body(qty: int) -> dict:
        return {
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v2, "quantity": qty}],
        }

    responses = await asyncio.gather(
        client.post("/api/v1/orders", json=_order_body(3)),
        client.post("/api/v1/orders", json=_order_body(3)),
    )
    statuses = sorted(r.status_code for r in responses)
    assert statuses == [201, 409]

    r_check = await client.get(f"/api/v1/products/{prod['slug']}?locale=ru")
    updated_variant = next(v for v in r_check.json()["variants"] if v["id"] == v2)
    assert updated_variant["stock"] == 2  # 5 - 3, ровно один заказ прошёл


async def test_coupon_discount_applied_to_order_total(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 1, п.1.3: скидка по купону реально уменьшает сумму заказа."""
    now = datetime.now(UTC)
    await client.post(
        "/api/v1/coupons",
        json={
            "code": "ORDER20",
            "type": "percentage",
            "value": 20,
            "startsAt": (now - timedelta(days=1)).isoformat(),
            "endsAt": (now + timedelta(days=30)).isoformat(),
        },
        headers=owner_auth,
    )
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]  # price=500000

    r = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
            "couponCode": "ORDER20",
        },
    )
    assert r.status_code == 201
    body = r.json()
    assert body["discountAmount"] == 100000  # 20% от 500000
    assert body["total"] == 400000


async def test_order_rejected_when_coupon_limit_exhausted(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 1, п.1.3: заказ отклоняется, если лимит использований купона исчерпан."""
    now = datetime.now(UTC)
    await client.post(
        "/api/v1/coupons",
        json={
            "code": "ONECODE",
            "type": "fixed_amount",
            "value": 10000,
            "maxUsesTotal": 1,
            "startsAt": (now - timedelta(days=1)).isoformat(),
            "endsAt": (now + timedelta(days=30)).isoformat(),
        },
        headers=owner_auth,
    )
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]

    def _order_body() -> dict:
        return {
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
            "couponCode": "ONECODE",
        }

    r1 = await client.post("/api/v1/orders", json=_order_body())
    assert r1.status_code == 201

    r2 = await client.post("/api/v1/orders", json=_order_body())
    assert r2.status_code == 409
    assert r2.json()["error"]["code"] == "coupon_invalid"


async def test_two_parallel_orders_for_single_use_coupon_only_one_succeeds(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 1, п.1.3: гонка данных на счётчик использований купона исключена."""
    now = datetime.now(UTC)
    await client.post(
        "/api/v1/coupons",
        json={
            "code": "RACECODE",
            "type": "fixed_amount",
            "value": 10000,
            "maxUsesTotal": 1,
            "startsAt": (now - timedelta(days=1)).isoformat(),
            "endsAt": (now + timedelta(days=30)).isoformat(),
        },
        headers=owner_auth,
    )
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]

    def _order_body(phone: str) -> dict:
        return {
            "customerName": "X",
            "customerPhone": phone,
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
            "couponCode": "RACECODE",
        }

    responses = await asyncio.gather(
        client.post("/api/v1/orders", json=_order_body("+998900000001")),
        client.post("/api/v1/orders", json=_order_body("+998900000002")),
    )
    statuses = sorted(r.status_code for r in responses)
    assert statuses == [201, 409]


async def test_order_rejected_with_422_when_customer_name_too_long(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    Волна 2, п.2.6: `max_length` в Pydantic-схемах синхронизирован с
    ограничениями БД (`orders.customer_name`: `String(255)`) — слишком
    длинный ввод отклоняется понятным `422`, а не падает необработанным
    исключением на уровне БД.
    """
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]

    r = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X" * 256,
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        },
    )
    assert r.status_code == 422


async def test_order_with_delivery_address_is_persisted_and_returned(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    2026-08-05: миграция bbbb946e5559 добавила структурированный адрес
    доставки (см. докстринг миграции и OrderCreateInput). Проверяем не
    только эхо в ответе POST (это мог бы сделать и баг, который просто
    возвращает вход как есть, не сохраняя в БД), но и что GET /orders/{id}
    отдельным запросом видит те же значения — то есть они реально дошли
    до таблицы `orders`, а не потерялись между Pydantic-схемой и ORM.
    """
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]

    order_body = {
        "customerName": "Aziz Karimov",
        "customerPhone": "+998901234567",
        "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        "deliveryCity": "Фергана",
        "deliveryStreet": "Мустакиллик",
        "deliveryBuilding": "12",
        "deliveryApartment": "5",
        "deliveryLandmark": "рядом с рынком, синие ворота",
    }
    create_resp = await client.post("/api/v1/orders", json=order_body)
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["deliveryCity"] == "Фергана"
    assert created["deliveryStreet"] == "Мустакиллик"
    assert created["deliveryBuilding"] == "12"
    assert created["deliveryApartment"] == "5"
    assert created["deliveryLandmark"] == "рядом с рынком, синие ворота"

    get_resp = await client.get(f"/api/v1/orders/{created['id']}", headers=owner_auth)
    assert get_resp.status_code == 200
    fetched = get_resp.json()
    assert fetched["deliveryCity"] == "Фергана"
    assert fetched["deliveryStreet"] == "Мустакиллик"
    assert fetched["deliveryBuilding"] == "12"
    assert fetched["deliveryApartment"] == "5"
    assert fetched["deliveryLandmark"] == "рядом с рынком, синие ворота"


async def test_order_without_delivery_address_fields_are_null(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Поля опциональны (nullable) — старый клиент без них не ломает заказ."""
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]

    r = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        },
    )
    assert r.status_code == 201
    body = r.json()
    assert body["deliveryCity"] is None
    assert body["deliveryStreet"] is None
    assert body["deliveryBuilding"] is None
    assert body["deliveryApartment"] is None
    assert body["deliveryLandmark"] is None


async def test_order_rejected_with_422_when_delivery_street_too_long(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """max_length в OrderCreateInput синхронизирован с orders.delivery_street: String(255)."""
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]

    r = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "X",
            "customerPhone": "+998900000001",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
            "deliveryStreet": "X" * 256,
        },
    )
    assert r.status_code == 422


async def _sign_in_customer(client: httpx.AsyncClient, monkeypatch, sub: str) -> dict:
    """2026-07: тот же паттерн, что в test_customer_auth.py — Google не вызывается по-настоящему."""
    import app.services.customer_auth_service as svc
    from app.repositories.interfaces.customer_repository import GoogleProfile

    def _fake_verify(id_token_str: str, *, client_id: str) -> GoogleProfile:
        return GoogleProfile(
            sub=sub, email=f"{sub}@example.com", full_name="Тест Покупателев", avatar_url=None
        )

    monkeypatch.setattr(svc, "verify_google_id_token", _fake_verify)
    r = await client.post("/api/v1/auth/customer/google", json={"idToken": "fake"})
    r.raise_for_status()
    body = r.json()
    return {
        "headers": {"Authorization": f"Bearer {body['tokens']['accessToken']}"},
        "customer_id": body["customer"]["id"],
    }


async def test_order_created_while_logged_in_gets_customer_id(
    client: httpx.AsyncClient, owner_auth: dict, monkeypatch
) -> None:
    """2026-07: customer_id из ВЕРИФИЦИРОВАННОГО токена, не из тела запроса."""
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    customer = await _sign_in_customer(client, monkeypatch, sub="order-sub-1")

    r = await client.post(
        "/api/v1/orders",
        json={
            "customerName": "Aziz Karimov",
            "customerPhone": "+998901234567",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        },
        headers=customer["headers"],
    )
    assert r.status_code == 201
    assert r.json()["customerId"] == customer["customer_id"]


async def test_orders_my_returns_only_own_orders(
    client: httpx.AsyncClient, owner_auth: dict, monkeypatch
) -> None:
    """/orders/my не должен показывать чужие заказы или гостевые."""
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    alice = await _sign_in_customer(client, monkeypatch, sub="order-sub-alice")
    bob = await _sign_in_customer(client, monkeypatch, sub="order-sub-bob")

    async def _place_order(headers: dict | None) -> None:
        body = {
            "customerName": "Test",
            "customerPhone": "+998900000002",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        }
        r = await client.post("/api/v1/orders", json=body, headers=headers or {})
        assert r.status_code == 201

    await _place_order(alice["headers"])
    await _place_order(bob["headers"])
    await _place_order(None)  # гостевой — не должен попасть ни к кому

    alice_orders = await client.get("/api/v1/orders/my", headers=alice["headers"])
    assert alice_orders.status_code == 200
    assert len(alice_orders.json()) == 1
    assert alice_orders.json()[0]["customerId"] == alice["customer_id"]


async def test_orders_my_requires_customer_auth(client: httpx.AsyncClient) -> None:
    r = await client.get("/api/v1/orders/my")
    assert r.status_code == 403


async def test_injected_customer_id_in_body_is_ignored(
    client: httpx.AsyncClient, owner_auth: dict, monkeypatch
) -> None:
    """OrderCreateInput не содержит customerId — подсунутое значение в JSON ни на что не влияет."""
    prod = await _setup_product(client, owner_auth)
    v1 = prod["variants"][0]["id"]
    customer = await _sign_in_customer(client, monkeypatch, sub="order-sub-honest")
    fake_id = str(uuid.uuid4())

    r = await client.post(
        "/api/v1/orders",
        json={
            "customerId": fake_id,
            "customerName": "Test",
            "customerPhone": "+998900000003",
            "items": [{"productId": prod["id"], "variantId": v1, "quantity": 1}],
        },
        headers=customer["headers"],
    )
    assert r.status_code == 201
    # Реальный customer_id пришёл из токена, не из подсунутого поля в теле.
    assert r.json()["customerId"] == customer["customer_id"]
    assert r.json()["customerId"] != fake_id
