"""RBAC: матрица прав по ролям на реальных защищённых эндпоинтах."""

import httpx

from app.domain.enums import RoleName
from tests.conftest import create_employee, login_as

_CATEGORY_BODY = {
    "translations": [{"locale": "ru", "fields": {"name": "Тест", "description": ""}}],
    "seo": [{"locale": "ru", "fields": {"metaTitle": "T", "metaDescription": "T"}}],
    "emoji": "🧪",
    "colorFrom": "#000",
    "colorTo": "#fff",
}


async def test_owner_can_create_category(client: httpx.AsyncClient, owner_auth: dict) -> None:
    r = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)
    assert r.status_code == 201


async def test_administrator_can_create_category(
    client: httpx.AsyncClient, admin_auth: dict
) -> None:
    r = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=admin_auth)
    assert r.status_code == 201


async def test_manager_forbidden_from_creating_category(
    client: httpx.AsyncClient, manager_auth: dict
) -> None:
    r = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=manager_auth)
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "forbidden"


async def test_seller_forbidden_from_creating_category(
    client: httpx.AsyncClient, seller_auth: dict
) -> None:
    r = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=seller_auth)
    assert r.status_code == 403


async def test_unauthenticated_forbidden_from_creating_category(
    client: httpx.AsyncClient,
) -> None:
    r = await client.post("/api/v1/categories", json=_CATEGORY_BODY)
    assert r.status_code == 403


async def test_seller_forbidden_from_managing_products(
    client: httpx.AsyncClient, owner_auth: dict, seller_auth: dict
) -> None:
    cat_resp = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)
    cat_id = cat_resp.json()["id"]

    prod_body = {
        "translations": [{"locale": "ru", "fields": {"name": "Товар", "description": ""}}],
        "seo": [{"locale": "ru", "fields": {"metaTitle": "T", "metaDescription": "T"}}],
        "brand": "B",
        "categoryId": cat_id,
        "basePrice": 1000,
        "status": "active",
        "isNew": False,
        "isFeatured": False,
        "season": "all",
        "images": [{"url": "https://x.com/1.jpg", "alt": "x"}],
        "variants": [
            {"size": "M", "colorName": "Black", "colorHex": "#000000", "price": 1000, "stock": 1}
        ],
    }
    r = await client.post("/api/v1/products", json=prod_body, headers=seller_auth)
    assert r.status_code == 403

    r_view = await client.get("/api/v1/products/admin", headers=seller_auth)
    assert r_view.status_code == 200  # seller имеет PRODUCTS_VIEW


async def test_manager_can_create_product_but_not_category(
    client: httpx.AsyncClient, owner_auth: dict, manager_auth: dict
) -> None:
    cat_resp = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=owner_auth)
    cat_id = cat_resp.json()["id"]

    prod_body = {
        "translations": [{"locale": "ru", "fields": {"name": "Товар", "description": ""}}],
        "seo": [{"locale": "ru", "fields": {"metaTitle": "T", "metaDescription": "T"}}],
        "brand": "B",
        "categoryId": cat_id,
        "basePrice": 1000,
        "status": "active",
        "isNew": False,
        "isFeatured": False,
        "season": "all",
        "images": [{"url": "https://x.com/1.jpg", "alt": "x"}],
        "variants": [
            {"size": "M", "colorName": "Black", "colorHex": "#000000", "price": 1000, "stock": 1}
        ],
    }
    r = await client.post("/api/v1/products", json=prod_body, headers=manager_auth)
    assert r.status_code == 201

    r2 = await client.post("/api/v1/categories", json=_CATEGORY_BODY, headers=manager_auth)
    assert r2.status_code == 403


async def test_orders_permission_split_by_role(
    client: httpx.AsyncClient, manager_auth: dict, seller_auth: dict
) -> None:
    # Manager: ORDERS_VIEW но не ORDERS_MANAGE. Seller: ни того, ни другого.
    r_manager = await client.get("/api/v1/orders", headers=manager_auth)
    assert r_manager.status_code == 200

    r_seller = await client.get("/api/v1/orders", headers=seller_auth)
    assert r_seller.status_code == 403


async def test_sales_record_single_permission_gates_both_view_and_record(
    client: httpx.AsyncClient, seller_auth: dict, manager_auth: dict
) -> None:
    # Оба (seller и manager) имеют SALES_RECORD по умолчанию — оба могут и
    # смотреть, и записывать (единый permission на весь раздел, см. коммит
    # про Store/SalesRecord/Coupon/ActivityLog и AdminSidebar.tsx).
    r1 = await client.get("/api/v1/sales-records", headers=seller_auth)
    assert r1.status_code == 200
    r2 = await client.get("/api/v1/sales-records", headers=manager_auth)
    assert r2.status_code == 200


async def test_activity_log_accessible_to_any_authenticated_employee(
    client: httpx.AsyncClient, seller_auth: dict, manager_auth: dict
) -> None:
    r1 = await client.get("/api/v1/activity-log", headers=seller_auth)
    assert r1.status_code == 200
    r2 = await client.get("/api/v1/activity-log", headers=manager_auth)
    assert r2.status_code == 200

    r3 = await client.get("/api/v1/activity-log")
    assert r3.status_code == 403


async def test_employees_view_vs_manage_permission_split(client: httpx.AsyncClient) -> None:
    from app.domain.entities.employee import ROLE_DEFAULT_PERMISSIONS
    from app.domain.enums import Permission

    # Администратор по умолчанию имеет EMPLOYEES_VIEW, но не EMPLOYEES_MANAGE.
    await create_employee(
        full_name="Plain Admin",
        login="plain_admin",
        password="Pass!234",
        role=RoleName.ADMINISTRATOR,
        permissions=ROLE_DEFAULT_PERMISSIONS[RoleName.ADMINISTRATOR],
    )
    plain_admin_auth = await login_as(client, "plain_admin", "Pass!234")

    r_view = await client.get("/api/v1/employees", headers=plain_admin_auth)
    assert r_view.status_code == 200

    r_manage = await client.post(
        "/api/v1/employees",
        json={
            "fullName": "New Guy",
            "login": "new_guy",
            "password": "Pass!234",
            "role": "seller",
            "permissions": [Permission.PRODUCTS_VIEW.value],
        },
        headers=plain_admin_auth,
    )
    assert r_manage.status_code == 403
