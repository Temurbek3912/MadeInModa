"""
Тесты плановых скидок (Discount campaign) — 2026-08-11, по запросу
владельца: скидка на срок, автоматический откат цены после окончания.

reconcile_due_discounts() вызывается напрямую через сервис (не через
ожидание фонового цикла — см. app/main.py lifespan) — тесты должны быть
детерминированными и быстрыми, не зависеть от реального таймера.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import httpx

from tests.test_products_categories import _make_category, _product_body


async def _make_product_with_variants(client: httpx.AsyncClient, owner_auth: dict) -> dict:
    category_id = await _make_category(client, owner_auth)
    r = await client.post(
        "/api/v1/products?locale=ru", json=_product_body(category_id), headers=owner_auth
    )
    assert r.status_code == 201
    return r.json()


async def _get_full_product(client: httpx.AsyncClient, owner_auth: dict, product_id: str) -> dict:
    r = await client.get(f"/api/v1/products/{product_id}/full", headers=owner_auth)
    assert r.status_code == 200
    return r.json()


# --- CRUD доступ ---


async def test_list_discounts_requires_products_manage(
    client: httpx.AsyncClient, seller_auth: dict
) -> None:
    r = await client.get("/api/v1/discounts", headers=seller_auth)
    assert r.status_code == 403


async def test_create_discount_requires_auth(client: httpx.AsyncClient) -> None:
    r = await client.post(
        "/api/v1/discounts",
        json={
            "productIds": ["00000000-0000-0000-0000-000000000001"],
            "type": "percentage",
            "value": 20,
            "startsAt": "2026-01-01T00:00:00Z",
            "endsAt": "2026-02-01T00:00:00Z",
        },
    )
    assert r.status_code == 403


# --- Валидация ---


async def test_create_discount_rejects_ends_before_starts(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    product = await _make_product_with_variants(client, owner_auth)
    r = await client.post(
        "/api/v1/discounts",
        json={
            "productIds": [product["id"]],
            "type": "percentage",
            "value": 20,
            "startsAt": "2026-02-01T00:00:00Z",
            "endsAt": "2026-01-01T00:00:00Z",
        },
        headers=owner_auth,
    )
    assert r.status_code == 422


async def test_create_discount_rejects_percentage_over_100(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    product = await _make_product_with_variants(client, owner_auth)
    r = await client.post(
        "/api/v1/discounts",
        json={
            "productIds": [product["id"]],
            "type": "percentage",
            "value": 150,
            "startsAt": "2026-01-01T00:00:00Z",
            "endsAt": "2026-02-01T00:00:00Z",
        },
        headers=owner_auth,
    )
    assert r.status_code == 422


# --- Создание: один товар и сразу несколько ---


async def test_create_discount_for_single_product(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    product = await _make_product_with_variants(client, owner_auth)
    r = await client.post(
        "/api/v1/discounts",
        json={
            "productIds": [product["id"]],
            "type": "percentage",
            "value": 20,
            "startsAt": "2026-01-01T00:00:00Z",
            "endsAt": "2026-02-01T00:00:00Z",
        },
        headers=owner_auth,
    )
    assert r.status_code == 201
    body = r.json()
    assert len(body) == 1
    assert body[0]["productId"] == product["id"]
    assert body[0]["productName"]  # денормализованное имя резолвится
    assert body[0]["appliedAt"] is None


async def test_create_discount_for_multiple_products_at_once(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """ "Можно сразу несколько товаров выбирать под акцию" — один вызов, список productIds."""
    p1 = await _make_product_with_variants(client, owner_auth)
    p2 = await _make_product_with_variants(client, owner_auth)
    r = await client.post(
        "/api/v1/discounts",
        json={
            "productIds": [p1["id"], p2["id"]],
            "type": "fixed_amount",
            "value": 50000,
            "startsAt": "2026-01-01T00:00:00Z",
            "endsAt": "2026-02-01T00:00:00Z",
        },
        headers=owner_auth,
    )
    assert r.status_code == 201
    body = r.json()
    assert len(body) == 2
    assert {d["productId"] for d in body} == {p1["id"], p2["id"]}


# --- Применение и откат по времени ---


async def test_reconcile_applies_due_discount_and_snapshots_original_price(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    product = await _make_product_with_variants(client, owner_auth)
    now = datetime.now(UTC)
    created = (
        await client.post(
            "/api/v1/discounts",
            json={
                "productIds": [product["id"]],
                "type": "percentage",
                "value": 20,
                "startsAt": (now - timedelta(days=1)).isoformat(),
                "endsAt": (now + timedelta(days=30)).isoformat(),
            },
            headers=owner_auth,
        )
    ).json()[0]
    assert created["appliedAt"] is None

    # GET /discounts сверяет due-скидки перед отдачей списка — не нужен
    # отдельный "применить сейчас" эндпоинт для теста.
    listing = (await client.get("/api/v1/discounts", headers=owner_auth)).json()
    reconciled = next(d for d in listing if d["id"] == created["id"])
    assert reconciled["appliedAt"] is not None

    full = await _get_full_product(client, owner_auth, product["id"])
    variants = {v["size"]: v for v in full["variants"]}
    # S: было price=320000 (плюс уже стоявший вручную compareAtPrice=400000,
    # который скидка ЗАМЕНЯЕТ собой на актуальный снимок — см. докстринг
    # IProductRepository.apply_discount_to_product).
    assert variants["S"]["compareAtPrice"] == 320000
    assert variants["S"]["price"] == 320000 - round(320000 * 0.20)
    # M: было price=320000, compareAtPrice не был задан.
    assert variants["M"]["compareAtPrice"] == 320000
    assert variants["M"]["price"] == 320000 - round(320000 * 0.20)
    # L: было price=350000.
    assert variants["L"]["compareAtPrice"] == 350000
    assert variants["L"]["price"] == 350000 - round(350000 * 0.20)


async def test_reconcile_reverts_price_after_period_ends(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Ключевое требование: цена должна вернуться на старую после окончания срока."""
    product = await _make_product_with_variants(client, owner_auth)
    now = datetime.now(UTC)
    # Уже применена (starts_at в прошлом) И уже истекла (ends_at тоже в прошлом) —
    # один reconcile должен и применить, и тут же откатить (порядок:
    # сначала откаты, потом применения — см. докстринг reconcile_due_discounts,
    # поэтому для ЭТОГО теста создаём в два шага: сначала применяем, потом отдельным
    # PATCH сдвигаем ends_at в прошлое, чтобы проверить именно переход applied → reverted).
    created = (
        await client.post(
            "/api/v1/discounts",
            json={
                "productIds": [product["id"]],
                "type": "percentage",
                "value": 20,
                "startsAt": (now - timedelta(days=10)).isoformat(),
                "endsAt": (now + timedelta(days=30)).isoformat(),
            },
            headers=owner_auth,
        )
    ).json()[0]
    await client.get("/api/v1/discounts", headers=owner_auth)  # применяет

    before_revert = await _get_full_product(client, owner_auth, product["id"])
    assert before_revert["variants"][0]["compareAtPrice"] is not None

    await client.patch(
        f"/api/v1/discounts/{created['id']}",
        json={
            "type": "percentage",
            "value": 20,
            "startsAt": (now - timedelta(days=10)).isoformat(),
            "endsAt": (now - timedelta(minutes=1)).isoformat(),
            "isActive": True,
        },
        headers=owner_auth,
    )

    listing = (await client.get("/api/v1/discounts", headers=owner_auth)).json()  # применяет откат
    reconciled = next(d for d in listing if d["id"] == created["id"])
    assert reconciled["isActive"] is False  # откат = деактивация, см. докстринг mark_reverted

    full = await _get_full_product(client, owner_auth, product["id"])
    variants = {v["size"]: v for v in full["variants"]}
    assert variants["S"]["price"] == 320000  # вернулась "как было до скидки"
    assert variants["S"]["compareAtPrice"] is None
    assert variants["M"]["price"] == 320000
    assert variants["L"]["price"] == 350000


async def test_deleting_applied_discount_reverts_price_immediately(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    product = await _make_product_with_variants(client, owner_auth)
    now = datetime.now(UTC)
    created = (
        await client.post(
            "/api/v1/discounts",
            json={
                "productIds": [product["id"]],
                "type": "fixed_amount",
                "value": 100000,
                "startsAt": (now - timedelta(days=1)).isoformat(),
                "endsAt": (now + timedelta(days=30)).isoformat(),
            },
            headers=owner_auth,
        )
    ).json()[0]
    await client.get("/api/v1/discounts", headers=owner_auth)  # применяет

    applied = await _get_full_product(client, owner_auth, product["id"])
    assert applied["variants"][0]["price"] == 220000  # 320000 - 100000

    dele = await client.delete(f"/api/v1/discounts/{created['id']}", headers=owner_auth)
    assert dele.status_code == 204

    reverted = await _get_full_product(client, owner_auth, product["id"])
    variants = {v["size"]: v for v in reverted["variants"]}
    assert variants["S"]["price"] == 320000
    assert variants["S"]["compareAtPrice"] is None


async def test_reconcile_does_not_touch_discount_not_yet_due(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    product = await _make_product_with_variants(client, owner_auth)
    now = datetime.now(UTC)
    await client.post(
        "/api/v1/discounts",
        json={
            "productIds": [product["id"]],
            "type": "percentage",
            "value": 20,
            "startsAt": (now + timedelta(days=5)).isoformat(),  # ещё не наступил
            "endsAt": (now + timedelta(days=35)).isoformat(),
        },
        headers=owner_auth,
    )
    listing = (await client.get("/api/v1/discounts", headers=owner_auth)).json()
    assert listing[0]["appliedAt"] is None

    full = await _get_full_product(client, owner_auth, product["id"])
    variants = {v["size"]: v for v in full["variants"]}
    assert variants["M"]["price"] == 320000  # не тронуто
    assert variants["M"]["compareAtPrice"] is None
