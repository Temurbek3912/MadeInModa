"""Store/SalesRecord/Coupon: публичные магазины, продажи со списанием остатка, купоны."""

import uuid
from datetime import UTC, datetime, timedelta

import httpx

from app.db.base import AsyncSessionLocal
from app.db.models.store import Store as StoreORM
from app.db.models.store import StoreTranslation


async def _seed_store(name: str = "Магазин ЦУМ") -> str:
    async with AsyncSessionLocal() as session:
        store = StoreORM(lat=40.38, lng=71.78, phone="+998911234567", contact_person="X")
        session.add(store)
        await session.flush()
        session.add(
            StoreTranslation(
                store_id=store.id,
                locale="ru",
                name=name,
                address="ул. X",
                city="Фергана",
                hours="10-20",
            )
        )
        await session.commit()
        return str(store.id)


_CATEGORY_BODY = {
    "translations": [{"locale": "ru", "fields": {"name": "Обувь", "description": ""}}],
    "seo": [{"locale": "ru", "fields": {"metaTitle": "О", "metaDescription": "О"}}],
    "emoji": "👟",
    "colorFrom": "#000",
    "colorTo": "#fff",
}


async def _setup_product(client: httpx.AsyncClient, owner_auth: dict) -> dict:
    cat_resp = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)
    cat_id = cat_resp.json()["id"]
    body = {
        "translations": [{"locale": "ru", "fields": {"name": "Товар", "description": ""}}],
        "seo": [{"locale": "ru", "fields": {"metaTitle": "Т", "metaDescription": "Т"}}],
        "brand": "B",
        "categoryId": cat_id,
        "basePrice": 1000,
        "status": "active",
        "isNew": False,
        "isFeatured": False,
        "season": "all",
        "images": [{"url": "https://x.com/1.jpg", "alt": "x"}],
        "variants": [
            {"size": "M", "colorName": "Black", "colorHex": "#000000", "price": 1000, "stock": 10}
        ],
    }
    r = await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    return r.json()


async def test_public_store_list_and_get(client: httpx.AsyncClient) -> None:
    store_id = await _seed_store()

    r = await client.get("/api/v1/stores?locale=ru")
    assert r.status_code == 200
    assert len(r.json()) == 1
    assert r.json()[0]["name"] == "Магазин ЦУМ"

    r2 = await client.get(f"/api/v1/stores/{store_id}?locale=ru")
    assert r2.status_code == 200

    r3 = await client.get(f"/api/v1/stores/{uuid.uuid4()}")
    assert r3.status_code == 404


async def test_store_full_returns_all_locale_translations(client: httpx.AsyncClient) -> None:
    """Интеграция frontend+backend: /stores/full — все переводы сразу."""
    store_id = await _seed_store()

    r = await client.get("/api/v1/stores/full")
    assert r.status_code == 200
    store = next(s for s in r.json() if s["id"] == store_id)
    assert any(t["fields"]["name"] == "Магазин ЦУМ" for t in store["translations"])

    r2 = await client.get(f"/api/v1/stores/{store_id}/full")
    assert r2.status_code == 200
    assert any(t["fields"]["name"] == "Магазин ЦУМ" for t in r2.json()["translations"])


async def test_sales_record_resolves_identity_server_side_and_decrements_stock(
    client: httpx.AsyncClient, owner_auth: dict, seller_auth: dict
) -> None:
    store_id = await _seed_store()
    prod = await _setup_product(client, owner_auth)
    variant_id = prod["variants"][0]["id"]

    r = await client.post(
        "/api/v1/sales-records",
        json={
            "productId": prod["id"],
            "variantId": variant_id,
            "quantity": 3,
            "unitPrice": 950,
            "storeId": store_id,
        },
        headers=seller_auth,
    )
    assert r.status_code == 201
    sale = r.json()

    me = await client.get("/api/v1/auth/me", headers=seller_auth)
    assert sale["employeeId"] == me.json()["id"]
    assert sale["employeeNameSnapshot"] == "Test Seller"
    assert sale["productNameSnapshot"] == "Товар"
    assert sale["size"] == "M"
    assert sale["unitPrice"] == 950  # клиентская цена используется как есть (легитимный торг)

    r_prod = await client.get(f"/api/v1/products/{prod['slug']}?locale=ru")
    assert r_prod.json()["totalStock"] == 7  # 10 - 3


async def test_seller_can_both_view_and_record_sales(
    client: httpx.AsyncClient, owner_auth: dict, seller_auth: dict
) -> None:
    store_id = await _seed_store()
    prod = await _setup_product(client, owner_auth)
    variant_id = prod["variants"][0]["id"]

    await client.post(
        "/api/v1/sales-records",
        json={
            "productId": prod["id"],
            "variantId": variant_id,
            "quantity": 1,
            "unitPrice": 1000,
            "storeId": store_id,
        },
        headers=seller_auth,
    )
    r = await client.get("/api/v1/sales-records", headers=seller_auth)
    assert r.status_code == 200
    assert len(r.json()) == 1


async def test_coupon_validation_is_case_insensitive(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    now = datetime.now(UTC)
    coupon_body = {
        "code": "summer20",
        "type": "percentage",
        "value": 20,
        "minOrderAmount": 100000,
        "maxUsesTotal": 5,
        "maxUsesPerCustomer": 1,
        "startsAt": (now - timedelta(days=1)).isoformat(),
        "endsAt": (now + timedelta(days=30)).isoformat(),
    }
    r = await client.post("/api/v1/coupons", json=coupon_body, headers=owner_auth)
    assert r.status_code == 201

    r_valid = await client.post(
        "/api/v1/coupons/validate", json={"code": "SUMMER20", "orderAmount": 500000}
    )
    assert r_valid.status_code == 200
    assert r_valid.json()["ok"] is True
    assert r_valid.json()["discountAmount"] == 100000


async def test_coupon_rejects_below_minimum_order(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    now = datetime.now(UTC)
    await client.post(
        "/api/v1/coupons",
        json={
            "code": "small10",
            "type": "fixed_amount",
            "value": 10000,
            "minOrderAmount": 100000,
            "startsAt": (now - timedelta(days=1)).isoformat(),
            "endsAt": (now + timedelta(days=30)).isoformat(),
        },
        headers=owner_auth,
    )
    r = await client.post(
        "/api/v1/coupons/validate", json={"code": "small10", "orderAmount": 50000}
    )
    assert r.json()["ok"] is False


async def test_unknown_coupon_returns_reason(client: httpx.AsyncClient) -> None:
    r = await client.post(
        "/api/v1/coupons/validate", json={"code": "nonexistent", "orderAmount": 500000}
    )
    assert r.json()["ok"] is False
    assert r.json()["reason"]


async def test_deactivated_coupon_fails_validation(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    now = datetime.now(UTC)
    r = await client.post(
        "/api/v1/coupons",
        json={
            "code": "toggle10",
            "type": "percentage",
            "value": 10,
            "startsAt": (now - timedelta(days=1)).isoformat(),
            "endsAt": (now + timedelta(days=30)).isoformat(),
        },
        headers=owner_auth,
    )
    coupon_id = r.json()["id"]

    await client.patch(f"/api/v1/coupons/{coupon_id}/active?is_active=false", headers=owner_auth)

    r_valid = await client.post(
        "/api/v1/coupons/validate", json={"code": "toggle10", "orderAmount": 500000}
    )
    assert r_valid.json()["ok"] is False


async def test_manager_forbidden_from_creating_coupon(
    client: httpx.AsyncClient, manager_auth: dict
) -> None:
    now = datetime.now(UTC)
    r = await client.post(
        "/api/v1/coupons",
        json={
            "code": "x",
            "type": "percentage",
            "value": 10,
            "startsAt": now.isoformat(),
            "endsAt": (now + timedelta(days=1)).isoformat(),
        },
        headers=manager_auth,
    )
    assert r.status_code == 403


async def test_activity_log_records_stock_change_from_sale(
    client: httpx.AsyncClient, owner_auth: dict, seller_auth: dict
) -> None:
    store_id = await _seed_store()
    prod = await _setup_product(client, owner_auth)
    variant_id = prod["variants"][0]["id"]

    await client.post(
        "/api/v1/sales-records",
        json={
            "productId": prod["id"],
            "variantId": variant_id,
            "quantity": 1,
            "unitPrice": 1000,
            "storeId": store_id,
        },
        headers=seller_auth,
    )
    r = await client.get("/api/v1/activity-log", headers=owner_auth)
    assert r.status_code == 200
    assert any(entry["field"] == "stock" for entry in r.json())
