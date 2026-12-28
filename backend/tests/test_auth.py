"""Auth: логин, refresh-ротация, смена пароля, принудительный отзыв сессий."""

import httpx

from app.domain.enums import RoleName
from tests.conftest import create_employee, login_as, owner_login_as


async def test_owner_login_wrong_password_rejected(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Owner", login="owner1", password="Correct!23", role=RoleName.OWNER
    )
    r = await client.post("/api/v1/auth/owner-login", json={"login": "owner1", "password": "wrong"})
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "unauthorized"


async def test_owner_login_success_issues_tokens(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Owner One", login="owner1", password="Correct!23", role=RoleName.OWNER
    )
    r = await client.post(
        "/api/v1/auth/owner-login", json={"login": "owner1", "password": "Correct!23"}
    )
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["isOwner"] is True
    assert body["user"]["role"] == "owner"
    assert body["tokens"]["expiresIn"] > 0


async def test_owner_via_employee_login_form_still_gets_full_owner_session(
    client: httpx.AsyncClient,
) -> None:
    """
    Регрессия 16.10.2026: владелец — обычная строка в `employees`, а
    `/auth/login` (форма входа сотрудника) ищет по login БЕЗ фильтра по
    роли, значит владелец технически проходит и её. Раньше
    `employee_to_user_dto` безусловно ставил `is_owner=False`, а список
    permissions у владельца пуст — получалась тихо выданная сессия БЕЗ
    единого права, и каждый защищённый эндпоинт отвечал 403 (владелец
    увидел это на реальных скриншотах: orders/employees/sales-records).
    """
    await create_employee(
        full_name="Owner Wrong Form",
        login="owner_wrong_form",
        password="Correct!23",
        role=RoleName.OWNER,
    )
    r = await client.post(
        "/api/v1/auth/login", json={"login": "owner_wrong_form", "password": "Correct!23"}
    )
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["isOwner"] is True
    assert body["user"]["role"] == "owner"

    headers = {"Authorization": f"Bearer {body['tokens']['accessToken']}"}
    for path in ("/api/v1/orders", "/api/v1/employees", "/api/v1/sales-records"):
        resp = await client.get(path, headers=headers)
        assert resp.status_code == 200, f"{path} -> {resp.status_code} {resp.text}"


async def test_regular_employee_login_does_not_gain_owner_flag(
    client: httpx.AsyncClient,
) -> None:
    """Обратная сторона той же правки: обычный сотрудник по-прежнему is_owner=False."""
    await create_employee(
        full_name="Manager X", login="manager_x", password="Pass!234", role=RoleName.MANAGER
    )
    r = await client.post("/api/v1/auth/login", json={"login": "manager_x", "password": "Pass!234"})
    assert r.status_code == 200
    assert r.json()["user"]["isOwner"] is False


async def test_me_requires_valid_token(client: httpx.AsyncClient, owner_auth: dict) -> None:
    r = await client.get("/api/v1/auth/me", headers=owner_auth)
    assert r.status_code == 200

    r = await client.get("/api/v1/auth/me")
    assert r.status_code == 403


async def test_employee_login_unknown_login_rejected(client: httpx.AsyncClient) -> None:
    r = await client.post("/api/v1/auth/login", json={"login": "nobody", "password": "whatever"})
    assert r.status_code == 401


async def test_inactive_employee_login_blocked(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Inactive",
        login="inactive1",
        password="Pass!234",
        role=RoleName.MANAGER,
        is_active=False,
    )
    r = await client.post("/api/v1/auth/login", json={"login": "inactive1", "password": "Pass!234"})
    assert r.status_code == 401
    assert "заблокирован" in r.json()["error"]["message"]


async def test_refresh_rotates_token_and_rejects_replay(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Seller Two", login="seller2", password="Pass!234", role=RoleName.SELLER
    )
    login_resp = await client.post(
        "/api/v1/auth/login", json={"login": "seller2", "password": "Pass!234"}
    )
    refresh_token = login_resp.json()["tokens"]["refreshToken"]

    r = await client.post("/api/v1/auth/refresh", json={"refreshToken": refresh_token})
    assert r.status_code == 200
    new_refresh = r.json()["tokens"]["refreshToken"]
    assert new_refresh != refresh_token

    # Старый refresh-токен больше не работает (replay-защита)
    r2 = await client.post("/api/v1/auth/refresh", json={"refreshToken": refresh_token})
    assert r2.status_code == 401


async def test_logout_revokes_single_session(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Seller Three", login="seller3", password="Pass!234", role=RoleName.SELLER
    )
    login_resp = await client.post(
        "/api/v1/auth/login", json={"login": "seller3", "password": "Pass!234"}
    )
    refresh_token = login_resp.json()["tokens"]["refreshToken"]

    r = await client.post("/api/v1/auth/logout", json={"refreshToken": refresh_token})
    assert r.status_code == 204

    r2 = await client.post("/api/v1/auth/refresh", json={"refreshToken": refresh_token})
    assert r2.status_code == 401


async def test_logout_all_revokes_every_session(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Owner Multi", login="owner_multi", password="Pass!234", role=RoleName.OWNER
    )
    session1 = await owner_login_as(client, "owner_multi", "Pass!234")
    login2 = await client.post(
        "/api/v1/auth/owner-login", json={"login": "owner_multi", "password": "Pass!234"}
    )
    refresh2 = login2.json()["tokens"]["refreshToken"]

    r = await client.post("/api/v1/auth/logout-all", headers=session1)
    assert r.status_code == 204

    r2 = await client.post("/api/v1/auth/refresh", json={"refreshToken": refresh2})
    assert r2.status_code == 401


async def test_change_password_flow(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Manager Pwd", login="manager_pwd", password="OldPass!23", role=RoleName.MANAGER
    )
    auth = await login_as(client, "manager_pwd", "OldPass!23")

    r = await client.post(
        "/api/v1/auth/change-password",
        json={"oldPassword": "WRONG", "newPassword": "NewPass!234"},
        headers=auth,
    )
    assert r.status_code == 401

    r = await client.post(
        "/api/v1/auth/change-password",
        json={"oldPassword": "OldPass!23", "newPassword": "NewPass!234"},
        headers=auth,
    )
    assert r.status_code == 200

    r = await client.post(
        "/api/v1/auth/login", json={"login": "manager_pwd", "password": "OldPass!23"}
    )
    assert r.status_code == 401

    r = await client.post(
        "/api/v1/auth/login", json={"login": "manager_pwd", "password": "NewPass!234"}
    )
    assert r.status_code == 200


async def test_revoke_sessions_blocks_privilege_escalation_against_owner(
    client: httpx.AsyncClient,
) -> None:
    from app.domain.entities.employee import ROLE_DEFAULT_PERMISSIONS
    from app.domain.enums import Permission

    # Важно: администратор ЯВНО получает EMPLOYEES_MANAGE (не входит в
    # дефолтный набор роли) — иначе запрос отклонился бы ещё на уровне
    # `require_permission`, и тест не проверял бы реальную owner-защиту.
    await create_employee(
        full_name="Admin With Manage",
        login="admin_with_manage2",
        password="Pass!234",
        role=RoleName.ADMINISTRATOR,
        permissions=[
            *ROLE_DEFAULT_PERMISSIONS[RoleName.ADMINISTRATOR],
            Permission.EMPLOYEES_MANAGE,
        ],
    )
    admin_auth = await login_as(client, "admin_with_manage2", "Pass!234")

    owner_id = await create_employee(
        full_name="Protected Owner",
        login="protected_owner",
        password="Pass!234",
        role=RoleName.OWNER,
    )
    r = await client.post(f"/api/v1/auth/revoke-sessions/{owner_id}", headers=admin_auth)
    assert r.status_code == 403


async def test_revoke_sessions_allows_admin_to_revoke_regular_employee(
    client: httpx.AsyncClient,
) -> None:
    from app.domain.entities.employee import ROLE_DEFAULT_PERMISSIONS
    from app.domain.enums import Permission

    # admin_auth (fixture) намеренно использует ТОЛЬКО дефолтные права роли,
    # которые НЕ включают EMPLOYEES_MANAGE (см. ROLE_DEFAULT_PERMISSIONS) —
    # здесь нужен администратор с явно выданным правом, как и в реальном
    # сценарии, где владелец сам решает выдавать ли его конкретному человеку.
    await create_employee(
        full_name="Admin With Manage",
        login="admin_with_manage",
        password="Pass!234",
        role=RoleName.ADMINISTRATOR,
        permissions=[
            *ROLE_DEFAULT_PERMISSIONS[RoleName.ADMINISTRATOR],
            Permission.EMPLOYEES_MANAGE,
        ],
    )
    admin_auth = await login_as(client, "admin_with_manage", "Pass!234")

    seller_id = await create_employee(
        full_name="Target Seller",
        login="target_seller",
        password="Pass!234",
        role=RoleName.SELLER,
    )
    login_resp = await client.post(
        "/api/v1/auth/login", json={"login": "target_seller", "password": "Pass!234"}
    )
    refresh_token = login_resp.json()["tokens"]["refreshToken"]

    r = await client.post(f"/api/v1/auth/revoke-sessions/{seller_id}", headers=admin_auth)
    assert r.status_code == 204

    r2 = await client.post("/api/v1/auth/refresh", json={"refreshToken": refresh_token})
    assert r2.status_code == 401


async def test_manager_cannot_revoke_sessions_without_employees_manage(
    client: httpx.AsyncClient, manager_auth: dict
) -> None:
    seller_id = await create_employee(
        full_name="Some Seller", login="some_seller", password="Pass!234", role=RoleName.SELLER
    )
    r = await client.post(f"/api/v1/auth/revoke-sessions/{seller_id}", headers=manager_auth)
    assert r.status_code == 403
