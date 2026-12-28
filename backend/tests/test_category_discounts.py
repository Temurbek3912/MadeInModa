"""
22.08.2026: скидка на целую категорию — снятие ограничения "только
product_id" от 11.08 (см. докстринг DiscountCampaignService). Стиль 1:1
с test_discounts.py — используются те же фикстуры/цены из
test_products_categories.py.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import httpx

from tests.test_products_categories import _make_category, _product_body

_OTHER_CATEGORY_BODY = {
    "translations": [{"locale": "ru", "fields": {"name": "Обувь", "description": ""}}],
    "seo": [{"locale": "ru", "fields": {"metaTitle": "Обувь", "metaDescription": "Обувь"}}],
    "emoji": "👟",
    "colorFrom": "#000000",
    "colorTo": "#333333",
}


async def _make_other_category(client: httpx.AsyncClient, owner_auth: dict) -> str:
    r = await client.post("/api/v1/categories", json=_OTHER_CATEGORY_BODY, headers=owner_auth)
    assert r.status_code == 201
    return r.json()["id"]


async def _get_full_product(client: httpx.AsyncClient, owner_auth: dict, product_id: str) -> dict:
    r = await client.get(f"/api/v1/products/{product_id}/full", headers=owner_auth)
    assert r.status_code == 200
    return r.json()


# --- Валидация: ровно одно из product_ids/category_id ---


async def test_create_discount_rejects_both_product_ids_and_category_id(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    category_id = await _make_category(client, owner_auth)
    product = await client.post(
        "/api/v1/products?locale=ru", json=_product_body(category_id), headers=owner_auth
    )
    r = await client.post(
        "/api/v1/discounts",
        json={
            "productIds": [product.json()["id"]],
            "categoryId": category_id,
            "type": "percentage",
            "value": 20,
            "startsAt": "2026-01-01T00:00:00Z",
            "endsAt": "2026-02-01T00:00:00Z",
        },
        headers=owner_auth,
    )
    assert r.status_code == 422


async def test_create_discount_rejects_neither_product_ids_nor_category_id(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r = await client.post(
        "/api/v1/discounts",
        json={
            "type": "percentage",
            "value": 20,
            "startsAt": "2026-01-01T00:00:00Z",
            "endsAt": "2026-02-01T00:00:00Z",
        },
        headers=owner_auth,
    )
    assert r.status_code == 422


async def test_create_category_discount_creates_single_row_with_category_name(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    category_id = await _make_category(client, owner_auth)
    r = await client.post(
        "/api/v1/discounts",
        json={
            "categoryId": category_id,
            "type": "percentage",
            "value": 20,
            "startsAt": "2026-01-01T00:00:00Z",
            "endsAt": "2026-02-01T00:00:00Z",
        },
        headers=owner_auth,
    )
    assert r.status_code == 201
    body = r.json()
    assert len(body) == 1  # ОДНА строка Discount на всю категорию, не по товару
    assert body[0]["categoryId"] == category_id
    assert body[0]["categoryName"] == "Платья"
    assert body[0]["productId"] is None


# --- reconcile: применение/откат по ВСЕМ товарам категории ---


async def test_reconcile_applies_category_discount_to_all_products_in_category(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    category_id = await _make_category(client, owner_auth)
    other_category_id = await _make_other_category(client, owner_auth)

    product_a = (
        await client.post(
            "/api/v1/products?locale=ru", json=_product_body(category_id), headers=owner_auth
        )
    ).json()
    product_b = (
        await client.post(
            "/api/v1/products?locale=ru", json=_product_body(category_id), headers=owner_auth
        )
    ).json()
    product_other = (
        await client.post(
            "/api/v1/products?locale=ru",
            json=_product_body(other_category_id),
            headers=owner_auth,
        )
    ).json()

    now = datetime.now(UTC)
    await client.post(
        "/api/v1/discounts",
        json={
            "categoryId": category_id,
            "type": "percentage",
            "value": 20,
            "startsAt": (now - timedelta(days=1)).isoformat(),
            "endsAt": (now + timedelta(days=30)).isoformat(),
        },
        headers=owner_auth,
    )

    # GET /discounts сверяет due-скидки перед отдачей списка (см. test_discounts.py).
    await client.get("/api/v1/discounts", headers=owner_auth)

    for product in (product_a, product_b):
        full = await _get_full_product(client, owner_auth, product["id"])
        m_variant = next(v for v in full["variants"] if v["size"] == "M")
        assert m_variant["compareAtPrice"] == 320000
        assert m_variant["price"] == 320000 - round(320000 * 0.20)

    # Товар из ДРУГОЙ категории — не тронут.
    full_other = await _get_full_product(client, owner_auth, product_other["id"])
    m_other = next(v for v in full_other["variants"] if v["size"] == "M")
    assert m_other["compareAtPrice"] is None
    assert m_other["price"] == 320000


async def test_reconcile_reverts_category_discount_for_all_products(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    category_id = await _make_category(client, owner_auth)
    product_a = (
        await client.post(
            "/api/v1/products?locale=ru", json=_product_body(category_id), headers=owner_auth
        )
    ).json()
    product_b = (
        await client.post(
            "/api/v1/products?locale=ru", json=_product_body(category_id), headers=owner_auth
        )
    ).json()

    now = datetime.now(UTC)
    created = (
        await client.post(
            "/api/v1/discounts",
            json={
                "categoryId": category_id,
                "type": "percentage",
                "value": 20,
                "startsAt": (now - timedelta(days=10)).isoformat(),
                "endsAt": (now + timedelta(days=30)).isoformat(),
            },
            headers=owner_auth,
        )
    ).json()[0]
    await client.get("/api/v1/discounts", headers=owner_auth)  # применяет ко всей категории

    for product in (product_a, product_b):
        full = await _get_full_product(client, owner_auth, product["id"])
        assert full["variants"][0]["compareAtPrice"] is not None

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
    await client.get("/api/v1/discounts", headers=owner_auth)  # применяет откат

    for product in (product_a, product_b):
        full = await _get_full_product(client, owner_auth, product["id"])
        m_variant = next(v for v in full["variants"] if v["size"] == "M")
        assert m_variant["price"] == 320000
        assert m_variant["compareAtPrice"] is None
