"""Employee: CRUD, полное исключение owner из API, уникальность логина, сброс пароля."""

import httpx

_CREATE_BODY = {
    "fullName": "Dilnoza Karimova",
    "login": "dilnoza.admin",
    "password": "DilnozaPass!23",
    "role": "administrator",
    "phone": None,
    "permissions": ["products.view", "products.manage"],
}


async def test_get_employee_by_id(client: httpx.AsyncClient, owner_auth: dict) -> None:
    """Интеграция frontend+backend: IEmployeeRepository.findById()."""
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    employee_id = r.json()["id"]

    r_get = await client.get(f"/api/v1/employees/{employee_id}", headers=owner_auth)
    assert r_get.status_code == 200
    assert r_get.json()["login"] == "dilnoza.admin"
    assert "password" not in r_get.json()


async def test_create_employee_returns_no_password(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    assert r.status_code == 201
    body = r.json()
    assert "password" not in body
    assert body["role"] == "administrator"


async def test_create_employee_rejects_short_password(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 3, п.B.8: min_length согласован с ChangePasswordRequest.new_password."""
    body = {**_CREATE_BODY, "login": "short.pass", "password": "abc123"}
    r = await client.post("/api/v1/employees", json=body, headers=owner_auth)
    assert r.status_code == 422


async def test_manager_forbidden_from_creating_employee(
    client: httpx.AsyncClient, manager_auth: dict
) -> None:
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=manager_auth)
    assert r.status_code == 403


async def test_role_owner_rejected_via_create_even_by_owner(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r = await client.post(
        "/api/v1/employees",
        json={**_CREATE_BODY, "login": "fakeowner", "role": "owner"},
        headers=owner_auth,
    )
    assert r.status_code == 422


async def test_role_owner_rejected_via_update(client: httpx.AsyncClient, owner_auth: dict) -> None:
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    emp_id = r.json()["id"]

    r2 = await client.patch(
        f"/api/v1/employees/{emp_id}", json={"role": "owner"}, headers=owner_auth
    )
    assert r2.status_code == 422


async def test_owner_never_appears_in_employee_list(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    assert r.status_code == 201

    r2 = await client.get("/api/v1/employees", headers=owner_auth)
    logins = [e["login"] for e in r2.json()]
    assert "dilnoza.admin" in logins
    assert "test_owner" not in logins  # owner_auth-фикстура создала владельца с этим логином


async def test_owner_id_operations_return_404(client: httpx.AsyncClient, owner_auth: dict) -> None:
    me = await client.get("/api/v1/auth/me", headers=owner_auth)
    owner_id = me.json()["id"]

    r1 = await client.patch(
        f"/api/v1/employees/{owner_id}", json={"fullName": "Hacked"}, headers=owner_auth
    )
    assert r1.status_code == 404

    r2 = await client.delete(f"/api/v1/employees/{owner_id}", headers=owner_auth)
    assert r2.status_code == 404

    r3 = await client.post(
        f"/api/v1/employees/{owner_id}/reset-password",
        json={"newPassword": "Hacked1234"},
        headers=owner_auth,
    )
    assert r3.status_code == 404

    r4 = await client.post(f"/api/v1/employees/{owner_id}/toggle-active", headers=owner_auth)
    assert r4.status_code == 404


async def test_check_login_uniqueness(client: httpx.AsyncClient, owner_auth: dict) -> None:
    await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)

    r_taken = await client.get(
        "/api/v1/employees/check-login?login=dilnoza.admin", headers=owner_auth
    )
    assert r_taken.json()["taken"] is True

    r_free = await client.get(
        "/api/v1/employees/check-login?login=totally_free", headers=owner_auth
    )
    assert r_free.json()["taken"] is False


async def test_create_with_duplicate_login_conflicts(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    assert r.status_code == 409


async def test_toggle_active_blocks_and_restores_login(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    emp_id = r.json()["id"]

    r_toggle = await client.post(f"/api/v1/employees/{emp_id}/toggle-active", headers=owner_auth)
    assert r_toggle.json()["isActive"] is False

    r_login = await client.post(
        "/api/v1/auth/login", json={"login": "dilnoza.admin", "password": "DilnozaPass!23"}
    )
    assert r_login.status_code == 401

    await client.post(f"/api/v1/employees/{emp_id}/toggle-active", headers=owner_auth)
    r_login2 = await client.post(
        "/api/v1/auth/login", json={"login": "dilnoza.admin", "password": "DilnozaPass!23"}
    )
    assert r_login2.status_code == 200


async def test_admin_password_reset_invalidates_old_session_and_password(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    emp_id = r.json()["id"]

    login_resp = await client.post(
        "/api/v1/auth/login", json={"login": "dilnoza.admin", "password": "DilnozaPass!23"}
    )
    old_refresh = login_resp.json()["tokens"]["refreshToken"]

    r_reset = await client.post(
        f"/api/v1/employees/{emp_id}/reset-password",
        json={"newPassword": "NewDilnozaPass!23"},
        headers=owner_auth,
    )
    assert r_reset.status_code == 204

    r_refresh = await client.post("/api/v1/auth/refresh", json={"refreshToken": old_refresh})
    assert r_refresh.status_code == 401

    r_old_pass = await client.post(
        "/api/v1/auth/login", json={"login": "dilnoza.admin", "password": "DilnozaPass!23"}
    )
    assert r_old_pass.status_code == 401

    r_new_pass = await client.post(
        "/api/v1/auth/login", json={"login": "dilnoza.admin", "password": "NewDilnozaPass!23"}
    )
    assert r_new_pass.status_code == 200


async def test_admin_password_reset_rejects_short_password_and_keeps_old_one(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """29.10.2026: владелец пытался сменить пароль на короткий (форма пропускала от 4 символов) и
    получал немой 422. Контракт backend — минимум 8 символов: 7 отклоняется (пароль НЕ меняется),
    ровно 8 принимается. Форма в админке теперь держит то же число (`MIN_PASSWORD_LENGTH`)."""
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    emp_id = r.json()["id"]

    r_short = await client.post(
        f"/api/v1/employees/{emp_id}/reset-password",
        json={"newPassword": "1234567"},
        headers=owner_auth,
    )
    assert r_short.status_code == 422
    assert r_short.json()["error"]["code"] == "validation_error"

    r_old = await client.post(
        "/api/v1/auth/login", json={"login": "dilnoza.admin", "password": "DilnozaPass!23"}
    )
    assert r_old.status_code == 200  # старый пароль не тронут

    r_ok = await client.post(
        f"/api/v1/employees/{emp_id}/reset-password",
        json={"newPassword": "12345678"},
        headers=owner_auth,
    )
    assert r_ok.status_code == 204


async def test_soft_delete_removes_from_list_and_blocks_login(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r = await client.post("/api/v1/employees", json=_CREATE_BODY, headers=owner_auth)
    emp_id = r.json()["id"]

    r_delete = await client.delete(f"/api/v1/employees/{emp_id}", headers=owner_auth)
    assert r_delete.status_code == 204

    r_list = await client.get("/api/v1/employees", headers=owner_auth)
    assert "dilnoza.admin" not in [e["login"] for e in r_list.json()]

    r_login = await client.post(
        "/api/v1/auth/login", json={"login": "dilnoza.admin", "password": "DilnozaPass!23"}
    )
    assert r_login.status_code == 401
