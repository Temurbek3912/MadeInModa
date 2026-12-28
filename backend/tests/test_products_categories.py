"""Product/Category: CRUD, агрегация DTO, adjustVariantStock, duplicate, защита категории."""

import httpx

_CATEGORY_BODY = {
    "translations": [
        {"locale": "ru", "fields": {"name": "Платья", "description": "Летние платья"}},
        {"locale": "en", "fields": {"name": "Dresses", "description": ""}},
    ],
    "seo": [
        {"locale": "ru", "fields": {"metaTitle": "Платья", "metaDescription": "Лучшие платья"}}
    ],
    "emoji": "👗",
    "colorFrom": "#f472b6",
    "colorTo": "#ec4899",
}


def _product_body(category_id: str) -> dict:
    return {
        "translations": [
            {"locale": "ru", "fields": {"name": "Летнее платье", "description": "Лёгкое"}},
            {"locale": "en", "fields": {"name": "Summer Dress", "description": "Light"}},
        ],
        "seo": [{"locale": "ru", "fields": {"metaTitle": "Платье", "metaDescription": "Купить"}}],
        "brand": "Made in Moda",
        "categoryId": category_id,
        "basePrice": 350000,
        "status": "active",
        "isNew": True,
        "isFeatured": False,
        "season": "summer",
        "images": [{"url": "https://example.com/img1.jpg", "alt": "Платье вид спереди"}],
        "variants": [
            {
                "size": "S",
                "colorName": "Красный",
                "colorHex": "#FF0000",
                "price": 320000,
                "compareAtPrice": 400000,
                "stock": 5,
            },
            {
                "size": "M",
                "colorName": "Красный",
                "colorHex": "#FF0000",
                "price": 320000,
                "stock": 10,
            },
            {"size": "L", "colorName": "Белый", "colorHex": "#FFFFFF", "price": 350000, "stock": 0},
        ],
    }


async def _make_category(client: httpx.AsyncClient, owner_auth: dict) -> str:
    r = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)
    assert r.status_code == 201
    return r.json()["id"]


async def _make_product(client: httpx.AsyncClient, owner_auth: dict, category_id: str) -> dict:
    r = await client.post(
        "/api/v1/products?locale=ru", json=_product_body(category_id), headers=owner_auth
    )
    assert r.status_code == 201
    return r.json()


async def test_category_public_list(client: httpx.AsyncClient, owner_auth: dict) -> None:
    await _make_category(client, owner_auth)
    r = await client.get("/api/v1/categories?locale=ru")
    assert r.status_code == 200
    assert len(r.json()) == 1
    assert r.json()[0]["name"] == "Платья"


async def test_product_creation_aggregates_correctly(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _make_category(client, owner_auth)
    prod = await _make_product(client, owner_auth, cat_id)

    assert prod["totalStock"] == 15
    assert prod["minPrice"] == 320000
    assert prod["maxDiscountPercent"] == 20
    assert prod["availableSizes"] == ["S", "M", "L"]
    assert len(prod["availableColors"]) == 2


async def test_public_catalog_shows_active_product(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _make_category(client, owner_auth)
    await _make_product(client, owner_auth, cat_id)

    r = await client.get("/api/v1/products?locale=ru")
    assert r.status_code == 200
    body = r.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["isNew"] is True
    assert body["meta"] == {"page": 1, "pageSize": 24, "totalItems": 1, "totalPages": 1}


async def test_get_product_by_slug(client: httpx.AsyncClient, owner_auth: dict) -> None:
    cat_id = await _make_category(client, owner_auth)
    prod = await _make_product(client, owner_auth, cat_id)

    r = await client.get(f"/api/v1/products/{prod['slug']}?locale=ru")
    assert r.status_code == 200
    assert r.json()["id"] == prod["id"]

    r404 = await client.get("/api/v1/products/does-not-exist")
    assert r404.status_code == 404
    assert r404.json()["error"]["code"] == "not_found"


async def test_adjust_variant_stock_updates_availability(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _make_category(client, owner_auth)
    prod = await _make_product(client, owner_auth, cat_id)
    variant_id = prod["variants"][2]["id"]  # L/White, stock=0

    r = await client.patch(
        f"/api/v1/products/{prod['id']}/variants/{variant_id}/stock?locale=ru",
        json={"newStock": 2},
        headers=owner_auth,
    )
    assert r.status_code == 200
    updated_variant = next(v for v in r.json()["variants"] if v["id"] == variant_id)
    assert updated_variant["stock"] == 2
    assert updated_variant["availability"] == "low_stock"
    assert r.json()["totalStock"] == 17


async def test_status_change_hides_from_public_catalog(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _make_category(client, owner_auth)
    prod = await _make_product(client, owner_auth, cat_id)

    r = await client.patch(
        f"/api/v1/products/{prod['id']}?locale=ru", json={"status": "draft"}, headers=owner_auth
    )
    assert r.status_code == 200
    assert r.json()["status"] == "draft"

    r2 = await client.get("/api/v1/products")
    assert len(r2.json()["items"]) == 0
    assert r2.json()["meta"]["totalItems"] == 0


async def test_duplicate_produces_distinct_slug_and_no_sku_collision(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _make_category(client, owner_auth)
    prod = await _make_product(client, owner_auth, cat_id)

    r = await client.post(f"/api/v1/products/{prod['id']}/duplicate?locale=ru", headers=owner_auth)
    assert r.status_code == 200
    copy = r.json()

    assert "copy" in copy["slug"]
    assert copy["status"] == "draft"

    orig_skus = {v["sku"] for v in prod["variants"]}
    copy_skus = {v["sku"] for v in copy["variants"]}
    assert orig_skus.isdisjoint(copy_skus)


async def test_soft_delete_hides_product_with_unified_404(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _make_category(client, owner_auth)
    prod = await _make_product(client, owner_auth, cat_id)

    r = await client.delete(f"/api/v1/products/{prod['id']}", headers=owner_auth)
    assert r.status_code == 204

    r2 = await client.get(f"/api/v1/products/{prod['slug']}")
    assert r2.status_code == 404
    assert r2.json()["error"]["code"] == "not_found"


async def test_category_delete_blocked_when_products_exist(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _make_category(client, owner_auth)
    await _make_product(client, owner_auth, cat_id)

    r = await client.delete(f"/api/v1/categories/{cat_id}", headers=owner_auth)
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "conflict"


async def test_category_delete_succeeds_when_empty(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _make_category(client, owner_auth)
    r = await client.delete(f"/api/v1/categories/{cat_id}", headers=owner_auth)
    assert r.status_code == 204


async def test_catalog_pagination_returns_requested_page(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 1, п.1.1: при большом числе товаров возвращается только запрошенная страница."""
    cat_id = await _make_category(client, owner_auth)
    for _ in range(5):
        await _make_product(client, owner_auth, cat_id)

    r = await client.get("/api/v1/products?locale=ru&page_size=2&page=1")
    assert r.status_code == 200
    body = r.json()
    assert len(body["items"]) == 2
    assert body["meta"] == {"page": 1, "pageSize": 2, "totalItems": 5, "totalPages": 3}

    r2 = await client.get("/api/v1/products?locale=ru&page_size=2&page=3")
    body2 = r2.json()
    assert len(body2["items"]) == 1
    assert body2["meta"]["page"] == 3
    assert body2["meta"]["totalItems"] == 5


async def test_catalog_brand_filter_applied_in_sql_not_in_python(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    Волна 1, п.1.1: фильтр по бренду должен ограничивать сам SQL-запрос
    (и, соответственно, totalItems в meta), а не отфильтровывать список
    постфактум в Python после полной загрузки каталога.
    """
    cat_id = await _make_category(client, owner_auth)
    body_a = _product_body(cat_id)
    body_a["brand"] = "BrandA"
    body_b = _product_body(cat_id)
    body_b["brand"] = "BrandB"
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_a, headers=owner_auth)
    ).status_code == 201
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_b, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products?locale=ru&brand=BrandA")
    assert r.status_code == 200
    body = r.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["brand"] == "BrandA"
    assert body["meta"]["totalItems"] == 1


async def test_catalog_ids_filter_returns_only_requested_products(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    2026-11-05: `?id=<uuid>&id=<uuid>` — выборка конкретных товаров (избранное, «недавно смотрели»)
    (раньше фронтенд ради этого выгружал весь каталог). Мусорные значения не должны ломать страницу:
    id приходят из localStorage покупателя.
    """
    cat_id = await _make_category(client, owner_auth)
    ids: list[str] = []
    for brand in ("IdsA", "IdsB", "IdsC"):
        body = _product_body(cat_id)
        body["brand"] = brand
        created = await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
        assert created.status_code == 201
        ids.append(created.json()["id"])

    two = await client.get(f"/api/v1/products?locale=ru&id={ids[0]}&id={ids[2]}")
    assert two.status_code == 200
    assert {item["id"] for item in two.json()["items"]} == {ids[0], ids[2]}
    assert two.json()["meta"]["totalItems"] == 2

    # Невалидный UUID среди нормальных — молча отбрасывается, остальные возвращаются.
    mixed = await client.get(f"/api/v1/products?locale=ru&id={ids[1]}&id=not-a-uuid")
    assert mixed.status_code == 200
    assert [item["id"] for item in mixed.json()["items"]] == [ids[1]]

    # Параметр передан, но валидных id нет — пустой список (а не весь каталог и не 422).
    garbage = await client.get("/api/v1/products?locale=ru&id=garbage")
    assert garbage.status_code == 200
    assert garbage.json()["items"] == []

    # Без параметра фильтра нет — видны все три.
    everything = await client.get("/api/v1/products?locale=ru")
    assert {item["id"] for item in everything.json()["items"]} >= set(ids)


async def test_catalog_season_filter_excludes_other_seasons(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """2026-08-11: фильтр по сезону — товар другого сезона не должен попадать в выдачу."""
    cat_id = await _make_category(client, owner_auth)
    body_summer = _product_body(cat_id)
    body_summer["season"] = "summer"
    body_winter = _product_body(cat_id)
    body_winter["season"] = "winter"
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_summer, headers=owner_auth)
    ).status_code == 201
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_winter, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products?locale=ru&season=winter")
    assert r.status_code == 200
    body = r.json()
    assert len(body["items"]) == 1
    assert body["meta"]["totalItems"] == 1


async def test_catalog_season_filter_includes_all_season_products(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    2026-08-11: товар с season='all' (актуален круглый год — базовая вещь/
    аксессуар) должен оставаться видимым при фильтре по ЛЮБОМУ конкретному
    сезону, а не только когда фильтр не применён вовсе — см. докстринг
    ProductQuery.season.
    """
    cat_id = await _make_category(client, owner_auth)
    body_winter = _product_body(cat_id)
    body_winter["season"] = "winter"
    body_all = _product_body(cat_id)
    body_all["season"] = "all"
    body_summer = _product_body(cat_id)
    body_summer["season"] = "summer"
    winter_id = (
        await client.post("/api/v1/products?locale=ru", json=body_winter, headers=owner_auth)
    ).json()["id"]
    all_id = (
        await client.post("/api/v1/products?locale=ru", json=body_all, headers=owner_auth)
    ).json()["id"]
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_summer, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products?locale=ru&season=winter")
    assert r.status_code == 200
    ids = {item["id"] for item in r.json()["items"]}
    assert ids == {winter_id, all_id}


async def test_admin_catalog_list_is_paginated(client: httpx.AsyncClient, owner_auth: dict) -> None:
    cat_id = await _make_category(client, owner_auth)
    for _ in range(3):
        await _make_product(client, owner_auth, cat_id)

    r = await client.get("/api/v1/products/admin?locale=ru&page_size=2&page=1", headers=owner_auth)
    assert r.status_code == 200
    body = r.json()
    assert len(body["items"]) == 2
    assert body["meta"]["totalItems"] == 3
    assert body["meta"]["totalPages"] == 2


async def test_product_rejected_with_422_when_brand_too_long(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 2, п.2.6: products.brand: String(255) — сверх этого 422, не 500."""
    cat_id = await _make_category(client, owner_auth)
    body = _product_body(cat_id)
    body["brand"] = "X" * 256
    r = await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    assert r.status_code == 422


async def test_search_matches_product_name(client: httpx.AsyncClient, owner_auth: dict) -> None:
    """Волна 3, п.D.1: полнотекстовый поиск по названию товара."""
    cat_id = await _make_category(client, owner_auth)
    body_a = _product_body(cat_id)
    body_a["translations"][0]["fields"]["name"] = "Замшевые ботинки Chelsea"
    body_b = _product_body(cat_id)
    body_b["translations"][0]["fields"]["name"] = "Летние сандалии"
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_a, headers=owner_auth)
    ).status_code == 201
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_b, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products?locale=ru&q=ботинки")
    body = r.json()
    assert body["meta"]["totalItems"] == 1
    assert "Chelsea" in body["items"][0]["name"]


async def test_search_matches_description_too(client: httpx.AsyncClient, owner_auth: dict) -> None:
    cat_id = await _make_category(client, owner_auth)
    body = _product_body(cat_id)
    body["translations"][0]["fields"]["name"] = "Кроссовки"
    body["translations"][0]["fields"]["description"] = "Сделаны из натуральной кожи premium"
    assert (
        await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products?locale=ru&q=кожи")
    assert r.json()["meta"]["totalItems"] == 1


async def test_search_matches_brand_even_without_name_match(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 3, п.D.1: поиск также матчит бренд (простой ILIKE, не tsvector)."""
    cat_id = await _make_category(client, owner_auth)
    body = _product_body(cat_id)
    body["brand"] = "UniqueBrandXYZ"
    assert (
        await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products?locale=ru&q=UniqueBrandXYZ")
    assert r.json()["meta"]["totalItems"] == 1


async def test_search_is_scoped_to_requested_locale(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 3, п.D.1: поиск идёт по переводу ЗАПРОШЕННОЙ локали, не по всем сразу."""
    cat_id = await _make_category(client, owner_auth)
    body = _product_body(cat_id)
    body["translations"] = [
        {"locale": "ru", "fields": {"name": "Кроссовки", "description": ""}},
        {"locale": "en", "fields": {"name": "Sneakers", "description": ""}},
    ]
    body["seo"] = [
        {"locale": "ru", "fields": {"metaTitle": "Т", "metaDescription": "Т"}},
        {"locale": "en", "fields": {"metaTitle": "T", "metaDescription": "T"}},
    ]
    assert (
        await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    ).status_code == 201

    r_en_search_ru_word = await client.get("/api/v1/products?locale=en&q=Кроссовки")
    assert r_en_search_ru_word.json()["meta"]["totalItems"] == 0

    r_en_search_en_word = await client.get("/api/v1/products?locale=en&q=Sneakers")
    assert r_en_search_en_word.json()["meta"]["totalItems"] == 1


async def test_search_with_no_matches_returns_empty_page(client: httpx.AsyncClient) -> None:
    r = await client.get("/api/v1/products?locale=ru&q=совершенно-несуществующий-запрос-xyz")
    assert r.status_code == 200
    assert r.json()["items"] == []
    assert r.json()["meta"]["totalItems"] == 0


async def test_search_combined_with_brand_filter(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Поиск и обычные фильтры (бренд) комбинируются через AND, не заменяют друг друга."""
    cat_id = await _make_category(client, owner_auth)
    body_a = _product_body(cat_id)
    body_a["translations"][0]["fields"]["name"] = "Городские кроссовки"
    body_a["brand"] = "BrandA"
    body_b = _product_body(cat_id)
    body_b["translations"][0]["fields"]["name"] = "Городские кроссовки"
    body_b["brand"] = "BrandB"
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_a, headers=owner_auth)
    ).status_code == 201
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_b, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products?locale=ru&q=кроссовки&brand=BrandA")
    body = r.json()
    assert body["meta"]["totalItems"] == 1
    assert body["items"][0]["brand"] == "BrandA"


async def test_category_full_endpoints_return_all_locales(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Интеграция frontend+backend: /categories/full, /categories/{id}/full — все переводы сразу."""
    cat_resp = await client.post(
        "/api/v1/categories",
        json={
            "translations": [
                {"locale": "ru", "fields": {"name": "Обувь", "description": ""}},
                {"locale": "en", "fields": {"name": "Shoes", "description": ""}},
            ],
            "seo": [
                {"locale": "ru", "fields": {"metaTitle": "О", "metaDescription": "О"}},
                {"locale": "en", "fields": {"metaTitle": "S", "metaDescription": "S"}},
            ],
            "emoji": "👟",
            "colorFrom": "#000",
            "colorTo": "#fff",
        },
        headers=owner_auth,
    )
    cat_id = cat_resp.json()["id"]

    r_list = await client.get("/api/v1/categories/full", headers=owner_auth)
    assert r_list.status_code == 200
    found = next(c for c in r_list.json() if c["id"] == cat_id)
    names = {t["locale"]: t["fields"]["name"] for t in found["translations"]}
    assert names == {"ru": "Обувь", "en": "Shoes"}

    r_one = await client.get(f"/api/v1/categories/{cat_id}/full", headers=owner_auth)
    assert r_one.status_code == 200
    names_one = {t["locale"]: t["fields"]["name"] for t in r_one.json()["translations"]}
    assert names_one == {"ru": "Обувь", "en": "Shoes"}


async def test_products_full_list_returns_all_locales_and_is_paginated(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    Интеграция frontend+backend: /products/full — важно, что этот маршрут
    вообще достижим (а не перехвачен GET /{slug}, зарегистрированным ниже
    по файлу специально после него).
    """
    cat_id = await _make_category(client, owner_auth)
    body = _product_body(cat_id)
    body["translations"] = [
        {"locale": "ru", "fields": {"name": "Кроссовки", "description": ""}},
        {"locale": "en", "fields": {"name": "Sneakers", "description": ""}},
    ]
    body["seo"] = [
        {"locale": "ru", "fields": {"metaTitle": "Т", "metaDescription": "Т"}},
        {"locale": "en", "fields": {"metaTitle": "T", "metaDescription": "T"}},
    ]
    assert (
        await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products/full", headers=owner_auth)
    assert r.status_code == 200
    body_resp = r.json()
    assert body_resp["meta"]["totalItems"] == 1
    names = {t["locale"]: t["fields"]["name"] for t in body_resp["items"][0]["translations"]}
    assert names == {"ru": "Кроссовки", "en": "Sneakers"}


async def test_get_product_full_returns_all_locales(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Мультиязычная форма редактирования: /products/{id}/full — все переводы сразу."""
    cat_id = await _make_category(client, owner_auth)
    body = _product_body(cat_id)
    body["translations"] = [
        {"locale": "ru", "fields": {"name": "Кроссовки", "description": "Описание ru"}},
        {"locale": "en", "fields": {"name": "Sneakers", "description": "Description en"}},
    ]
    body["seo"] = [
        {"locale": "ru", "fields": {"metaTitle": "Т", "metaDescription": "Т"}},
        {"locale": "en", "fields": {"metaTitle": "T", "metaDescription": "T"}},
    ]
    prod_resp = await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    product_id = prod_resp.json()["id"]

    r = await client.get(f"/api/v1/products/{product_id}/full", headers=owner_auth)
    assert r.status_code == 200
    full = r.json()
    locales = {t["locale"] for t in full["translations"]}
    assert locales == {"ru", "en"}
    names = {t["locale"]: t["fields"]["name"] for t in full["translations"]}
    assert names == {"ru": "Кроссовки", "en": "Sneakers"}


async def test_get_product_full_is_public(client: httpx.AsyncClient, owner_auth: dict) -> None:
    """
    Интеграция frontend+backend: `/products/{id}/full` намеренно публичный
    (без RBAC) — используется публичной статической генерацией страниц на
    фронтенде (`generateStaticParams`), которая вызывается на этапе сборки
    без залогиненного пользователя вообще. Та же модель доступа, что была у
    localStorage-версии (`LocalProductRepository.findAll()` не имел
    контроля доступа технически).
    """
    cat_id = await _make_category(client, owner_auth)
    prod_resp = await client.post(
        "/api/v1/products?locale=ru", json=_product_body(cat_id), headers=owner_auth
    )
    product_id = prod_resp.json()["id"]

    r = await client.get(f"/api/v1/products/{product_id}/full")
    assert r.status_code == 200


async def test_two_products_same_brand_size_color_get_unique_skus(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Regression: generate_sku() collision fix found while testing Review/Favorite."""
    cat_id = await _make_category(client, owner_auth)
    prod1 = await _make_product(client, owner_auth, cat_id)
    prod2 = await _make_product(client, owner_auth, cat_id)

    skus1 = {v["sku"] for v in prod1["variants"]}
    skus2 = {v["sku"] for v in prod2["variants"]}
    assert skus1.isdisjoint(skus2)


async def test_facets_returns_distinct_brands_colors_sizes(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    2026-07, фаза 1 п.5 бэклога: раньше бренды/цвета/размеры каталога были
    захардкожены на фронте (демо-список с ZARA/H&M и т.п.) — теперь должны
    приходить из реальных товаров. `_product_body()` даёт варианты
    S/Красный, M/Красный, L/Белый — из двух товаров с разными брендами
    ожидаем 2 бренда, 2 цвета (без дублирования "Красный"), 3 размера.
    """
    cat_id = await _make_category(client, owner_auth)
    body_a = _product_body(cat_id)
    body_a["brand"] = "BrandA"
    body_b = _product_body(cat_id)
    body_b["brand"] = "BrandB"
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_a, headers=owner_auth)
    ).status_code == 201
    assert (
        await client.post("/api/v1/products?locale=ru", json=body_b, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products/facets")
    assert r.status_code == 200
    body = r.json()
    assert body["brands"] == ["BrandA", "BrandB"]
    assert {c["name"] for c in body["colors"]} == {"Красный", "Белый"}
    assert {c["hex"] for c in body["colors"] if c["name"] == "Красный"} == {"#FF0000"}
    assert body["sizes"] == ["S", "M", "L"]


async def test_facets_excludes_inactive_products(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Бренд снятого с продажи (draft) товара не должен предлагаться как фильтр."""
    cat_id = await _make_category(client, owner_auth)
    body = _product_body(cat_id)
    body["brand"] = "DraftOnlyBrand"
    body["status"] = "draft"
    assert (
        await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products/facets")
    assert r.status_code == 200
    assert "DraftOnlyBrand" not in r.json()["brands"]


async def test_facets_is_public(client: httpx.AsyncClient) -> None:
    """Тот же уровень доступа, что и у самого каталога — без токена."""
    r = await client.get("/api/v1/products/facets")
    assert r.status_code == 200
    assert set(r.json().keys()) == {"brands", "colors", "sizes"}


async def test_composition_and_care_instructions_persist(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """2026-07, фаза 1 п.6 бэклога: реальные данные конкретного товара, не общий текст на фронте."""
    cat_id = await _make_category(client, owner_auth)
    body = _product_body(cat_id)
    body["translations"][0]["fields"]["composition"] = "100% хлопок"
    body["translations"][0]["fields"]["careInstructions"] = "Стирать при 30°C"
    r = await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    assert r.status_code == 201
    slug = r.json()["slug"]
    product_id = r.json()["id"]

    public = await client.get(f"/api/v1/products/{slug}?locale=ru")
    assert public.status_code == 200
    assert public.json()["composition"] == "100% хлопок"
    assert public.json()["careInstructions"] == "Стирать при 30°C"

    full = await client.get(f"/api/v1/products/{product_id}/full", headers=owner_auth)
    assert full.status_code == 200
    ru_translation = next(t for t in full.json()["translations"] if t["locale"] == "ru")
    assert ru_translation["fields"]["composition"] == "100% хлопок"
    assert ru_translation["fields"]["careInstructions"] == "Стирать при 30°C"


async def test_composition_defaults_to_empty_when_not_provided(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """~10 000 существующих товаров не заполняют это поле сразу — не должно быть ошибкой/None."""
    cat_id = await _make_category(client, owner_auth)
    product = await _make_product(client, owner_auth, cat_id)  # composition не задан в теле

    public = await client.get(f"/api/v1/products/{product['slug']}?locale=ru")
    assert public.status_code == 200
    assert public.json()["composition"] == ""
    assert public.json()["careInstructions"] == ""


async def test_search_finds_product_by_composition(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """search_vector расширен на composition/care — иначе поиск "кашемир" ничего не найдёт."""
    cat_id = await _make_category(client, owner_auth)
    body = _product_body(cat_id)
    body["translations"][0]["fields"]["composition"] = "100% кашемир"
    assert (
        await client.post("/api/v1/products?locale=ru", json=body, headers=owner_auth)
    ).status_code == 201

    r = await client.get("/api/v1/products?locale=ru&q=кашемир")
    assert r.status_code == 200
    assert r.json()["meta"]["totalItems"] == 1


async def test_price_range_filter(client: httpx.AsyncClient, owner_auth: dict) -> None:
    """
    2026-07, фаза 3 бэклога, п.10. "ЕСТЬ хотя бы один вариант в диапазоне" —
    дешёвый товар (все варианты ~50k) и обычный (_product_body ~320-350k).
    """
    cat_id = await _make_category(client, owner_auth)
    cheap = _product_body(cat_id)
    for v in cheap["variants"]:
        v["price"] = 50000
        v["compareAtPrice"] = None
    assert (
        await client.post("/api/v1/products?locale=ru", json=cheap, headers=owner_auth)
    ).status_code == 201
    assert (
        await client.post(
            "/api/v1/products?locale=ru", json=_product_body(cat_id), headers=owner_auth
        )
    ).status_code == 201

    cheap_only = await client.get("/api/v1/products?locale=ru&max_price=100000")
    assert cheap_only.json()["meta"]["totalItems"] == 1

    expensive_only = await client.get("/api/v1/products?locale=ru&min_price=300000")
    assert expensive_only.json()["meta"]["totalItems"] == 1

    both = await client.get("/api/v1/products?locale=ru&min_price=0&max_price=1000000")
    assert both.json()["meta"]["totalItems"] == 2

    none_match = await client.get("/api/v1/products?locale=ru&min_price=900000")
    assert none_match.json()["meta"]["totalItems"] == 0
