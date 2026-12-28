"""Review/Favorite: модерация, средний рейтинг, изоляция избранного по покупателю."""

import uuid

import httpx

_CATEGORY_BODY = {
    "translations": [{"locale": "ru", "fields": {"name": "Сумки", "description": ""}}],
    "seo": [{"locale": "ru", "fields": {"metaTitle": "С", "metaDescription": "С"}}],
    "emoji": "👜",
    "colorFrom": "#000",
    "colorTo": "#fff",
}


def _product_body() -> dict:
    return {
        "translations": [{"locale": "ru", "fields": {"name": "Сумка кожаная", "description": ""}}],
        "seo": [{"locale": "ru", "fields": {"metaTitle": "С", "metaDescription": "С"}}],
        "brand": "MB",
        "basePrice": 800000,
        "status": "active",
        "isNew": False,
        "isFeatured": False,
        "season": "all",
        "images": [{"url": "https://x.com/1.jpg", "alt": "x"}],
        "variants": [
            {
                "size": "one",
                "colorName": "Black",
                "colorHex": "#000000",
                "price": 800000,
                "stock": 3,
            }
        ],
    }


async def _setup_product(client: httpx.AsyncClient, owner_auth: dict) -> str:
    cat_resp = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)
    cat_id = cat_resp.json()["id"]
    body = {**_product_body(), "categoryId": cat_id}
    prod_resp = await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    return prod_resp.json()["id"]


async def test_anonymous_review_creation_succeeds(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    prod_id = await _setup_product(client, owner_auth)
    customer_id = str(uuid.uuid4())

    r = await client.post(
        "/api/v1/reviews",
        json={
            "productId": prod_id,
            "customerId": customer_id,
            "customerName": "Aziz K.",
            "rating": 5,
            "comment": "Отличная сумка!",
        },
    )
    assert r.status_code == 201
    review = r.json()
    assert review["isPublished"] is False
    # Интеграция frontend+backend (2026-07): customerId теперь ВКЛЮЧЁН в
    # ответ — domain-тип Review на фронте требует его как обязательное поле
    # (см. докстринг ReviewDTO). customer_id и так не секрет в этой системе:
    # тот же id открыто используется в URL GET /favorites/{customer_id}.
    assert review["customerId"] == customer_id


async def test_unpublished_review_hidden_from_public_list(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    prod_id = await _setup_product(client, owner_auth)
    await client.post(
        "/api/v1/reviews",
        json={
            "productId": prod_id,
            "customerId": str(uuid.uuid4()),
            "customerName": "X",
            "rating": 5,
            "comment": "y",
        },
    )
    r = await client.get(f"/api/v1/reviews/product/{prod_id}")
    assert r.status_code == 200
    assert len(r.json()) == 0

    r_rating = await client.get(f"/api/v1/reviews/product/{prod_id}/rating")
    assert r_rating.json()["averageRating"] == 0.0


async def test_rating_out_of_range_rejected(client: httpx.AsyncClient, owner_auth: dict) -> None:
    prod_id = await _setup_product(client, owner_auth)
    base = {
        "productId": prod_id,
        "customerId": str(uuid.uuid4()),
        "customerName": "X",
        "comment": "y",
    }
    r1 = await client.post("/api/v1/reviews", json={**base, "rating": 6})
    assert r1.status_code == 422
    r2 = await client.post("/api/v1/reviews", json={**base, "rating": 0})
    assert r2.status_code == 422


async def test_seller_forbidden_from_moderating(
    client: httpx.AsyncClient, owner_auth: dict, seller_auth: dict
) -> None:
    prod_id = await _setup_product(client, owner_auth)
    r = await client.post(
        "/api/v1/reviews",
        json={
            "productId": prod_id,
            "customerId": str(uuid.uuid4()),
            "customerName": "X",
            "rating": 4,
            "comment": "y",
        },
    )
    review_id = r.json()["id"]

    r_mod = await client.patch(
        f"/api/v1/reviews/{review_id}/moderate?is_published=true", headers=seller_auth
    )
    assert r_mod.status_code == 403


async def test_owner_can_publish_and_review_becomes_visible(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    prod_id = await _setup_product(client, owner_auth)
    r = await client.post(
        "/api/v1/reviews",
        json={
            "productId": prod_id,
            "customerId": str(uuid.uuid4()),
            "customerName": "X",
            "rating": 5,
            "comment": "y",
        },
    )
    review_id = r.json()["id"]

    r_mod = await client.patch(
        f"/api/v1/reviews/{review_id}/moderate?is_published=true", headers=owner_auth
    )
    assert r_mod.status_code == 200
    assert r_mod.json()["isPublished"] is True

    r_list = await client.get(f"/api/v1/reviews/product/{prod_id}")
    assert len(r_list.json()) == 1


async def test_average_rating_excludes_unpublished_and_updates_correctly(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    prod_id = await _setup_product(client, owner_auth)

    r1 = await client.post(
        "/api/v1/reviews",
        json={
            "productId": prod_id,
            "customerId": str(uuid.uuid4()),
            "customerName": "A",
            "rating": 5,
            "comment": "y",
        },
    )
    r2 = await client.post(
        "/api/v1/reviews",
        json={
            "productId": prod_id,
            "customerId": str(uuid.uuid4()),
            "customerName": "B",
            "rating": 3,
            "comment": "y",
        },
    )
    review1_id, review2_id = r1.json()["id"], r2.json()["id"]

    await client.patch(
        f"/api/v1/reviews/{review1_id}/moderate?is_published=true", headers=owner_auth
    )
    r_rating = await client.get(f"/api/v1/reviews/product/{prod_id}/rating")
    assert r_rating.json()["averageRating"] == 5.0

    await client.patch(
        f"/api/v1/reviews/{review2_id}/moderate?is_published=true", headers=owner_auth
    )
    r_rating2 = await client.get(f"/api/v1/reviews/product/{prod_id}/rating")
    assert r_rating2.json()["averageRating"] == 4.0


async def test_delete_review_recomputes_rating(client: httpx.AsyncClient, owner_auth: dict) -> None:
    prod_id = await _setup_product(client, owner_auth)
    r = await client.post(
        "/api/v1/reviews",
        json={
            "productId": prod_id,
            "customerId": str(uuid.uuid4()),
            "customerName": "X",
            "rating": 5,
            "comment": "y",
        },
    )
    review_id = r.json()["id"]
    await client.patch(
        f"/api/v1/reviews/{review_id}/moderate?is_published=true", headers=owner_auth
    )

    r_delete = await client.delete(f"/api/v1/reviews/{review_id}", headers=owner_auth)
    assert r_delete.status_code == 204

    r_rating = await client.get(f"/api/v1/reviews/product/{prod_id}/rating")
    assert r_rating.json()["averageRating"] == 0.0


async def test_favorites_toggle_on_and_off(client: httpx.AsyncClient, owner_auth: dict) -> None:
    prod_id = await _setup_product(client, owner_auth)
    customer_id = str(uuid.uuid4())

    r_on = await client.post(f"/api/v1/favorites/{customer_id}/{prod_id}/toggle")
    assert r_on.status_code == 200
    assert r_on.json()["isFavorite"] is True

    r_list = await client.get(f"/api/v1/favorites/{customer_id}")
    assert prod_id in r_list.json()

    r_off = await client.post(f"/api/v1/favorites/{customer_id}/{prod_id}/toggle")
    assert r_off.json()["isFavorite"] is False

    r_list2 = await client.get(f"/api/v1/favorites/{customer_id}")
    assert prod_id not in r_list2.json()


async def test_favorites_isolated_per_customer(client: httpx.AsyncClient, owner_auth: dict) -> None:
    prod_id = await _setup_product(client, owner_auth)
    customer_a, customer_b = str(uuid.uuid4()), str(uuid.uuid4())

    await client.post(f"/api/v1/favorites/{customer_a}/{prod_id}/toggle")

    r_b = await client.get(f"/api/v1/favorites/{customer_b}")
    assert r_b.json() == []
