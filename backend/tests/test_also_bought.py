"""
Тесты для GET /products/{id}/also-bought — 2026-08-11, "также покупают с
этим" (по запросу владельца, НАСТОЯЩАЯ версия на истории заказов).
"""

from __future__ import annotations

import httpx

_CATEGORY_BODY = {
    "translations": [{"locale": "ru", "fields": {"name": "Категория", "description": ""}}],
    "seo": [{"locale": "ru", "fields": {"metaTitle": "К", "metaDescription": "К"}}],
    "emoji": "🛍",
    "colorFrom": "#000",
    "colorTo": "#fff",
}


def _product_body(name: str, category_id: str) -> dict:
    return {
        "translations": [{"locale": "ru", "fields": {"name": name, "description": ""}}],
        "seo": [{"locale": "ru", "fields": {"metaTitle": name, "metaDescription": name}}],
        "brand": "Made in Moda",
        "categoryId": category_id,
        "basePrice": 300000,
        "status": "active",
        "isNew": False,
        "isFeatured": False,
        "season": "all",
        "images": [{"url": "https://x.com/1.jpg", "alt": "x"}],
        "variants": [
            {
                "size": "M",
                "colorName": "Черный",
                "colorHex": "#000000",
                "price": 300000,
                "stock": 50,
            }
        ],
    }


async def _make_product(
    client: httpx.AsyncClient, owner_auth: dict, category_id: str, name: str
) -> dict:
    r = await client.post(
        "/api/v1/products?locale=ru", json=_product_body(name, category_id), headers=owner_auth
    )
    assert r.status_code == 201
    return r.json()


async def _order_with_products(client: httpx.AsyncClient, products: list[dict]) -> str:
    items = [
        {"productId": p["id"], "variantId": p["variants"][0]["id"], "quantity": 1} for p in products
    ]
    r = await client.post(
        "/api/v1/orders",
        json={"customerName": "X", "customerPhone": "+998900000001", "items": items},
    )
    assert r.status_code == 201
    return r.json()["id"]


async def _cancel_order(client: httpx.AsyncClient, owner_auth: dict, order_id: str) -> None:
    r = await client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "cancelled"}, headers=owner_auth
    )
    assert r.status_code == 200


async def test_also_bought_empty_when_no_order_history(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Пустой список (200, не 404) — нормальный исход для товара без истории заказов."""
    cat = (await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)).json()
    product = await _make_product(client, owner_auth, cat["id"], "Одинокий товар")

    r = await client.get(f"/api/v1/products/{product['id']}/also-bought")
    assert r.status_code == 200
    assert r.json() == []


async def test_also_bought_requires_at_least_two_co_purchases(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Один совместный заказ — случайность, не "часто покупают вместе"; порог не пройден."""
    cat = (await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)).json()
    a = await _make_product(client, owner_auth, cat["id"], "Товар А")
    b = await _make_product(client, owner_auth, cat["id"], "Товар Б")
    await _order_with_products(client, [a, b])

    r = await client.get(f"/api/v1/products/{a['id']}/also-bought")
    assert r.json() == []


async def test_also_bought_returns_products_from_two_or_more_shared_orders(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat = (await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)).json()
    a = await _make_product(client, owner_auth, cat["id"], "Товар А")
    b = await _make_product(client, owner_auth, cat["id"], "Товар Б")
    await _order_with_products(client, [a, b])
    await _order_with_products(client, [a, b])

    r = await client.get(f"/api/v1/products/{a['id']}/also-bought")
    assert r.status_code == 200
    body = r.json()
    assert len(body) == 1
    assert body[0]["id"] == b["id"]


async def test_also_bought_excludes_cancelled_orders(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Отменённый заказ — не состоявшаяся покупка, в статистику совместных покупок не идёт."""
    cat = (await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)).json()
    a = await _make_product(client, owner_auth, cat["id"], "Товар А")
    b = await _make_product(client, owner_auth, cat["id"], "Товар Б")
    order1 = await _order_with_products(client, [a, b])
    await _order_with_products(client, [a, b])
    await _cancel_order(
        client, owner_auth, order1
    )  # остаётся только 1 действительный совместный заказ

    r = await client.get(f"/api/v1/products/{a['id']}/also-bought")
    assert r.json() == []


async def test_also_bought_ordered_by_co_purchase_frequency(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Товар, купленный ВМЕСТЕ чаще, должен идти первым."""
    cat = (await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)).json()
    a = await _make_product(client, owner_auth, cat["id"], "Товар А")
    b = await _make_product(client, owner_auth, cat["id"], "Товар Б (чаще)")
    c = await _make_product(client, owner_auth, cat["id"], "Товар В (реже)")
    for _ in range(3):
        await _order_with_products(client, [a, b])
    for _ in range(2):
        await _order_with_products(client, [a, c])

    r = await client.get(f"/api/v1/products/{a['id']}/also-bought")
    body = r.json()
    assert [item["id"] for item in body] == [b["id"], c["id"]]


async def test_also_bought_is_not_symmetric_placeholder_for_unrelated_product(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Товар без общих заказов с A не появляется в его "также покупают"."""
    cat = (await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)).json()
    a = await _make_product(client, owner_auth, cat["id"], "Товар А")
    b = await _make_product(client, owner_auth, cat["id"], "Товар Б")
    unrelated = await _make_product(client, owner_auth, cat["id"], "Совсем другой товар")
    await _order_with_products(client, [a, b])
    await _order_with_products(client, [a, b])

    r = await client.get(f"/api/v1/products/{a['id']}/also-bought")
    ids = {item["id"] for item in r.json()}
    assert unrelated["id"] not in ids
