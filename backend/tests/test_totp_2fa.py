"""
2FA / TOTP (волна 3, п.B.4 техаудита от 2026-07-06).

Использует `pyotp` в тестах так же, как это делало бы реальное
приложение-аутентификатор — генерирует настоящий текущий код из секрета,
полученного от `/auth/2fa/setup`, а не мокает `totp.verify_code`.
"""

import httpx
import pyotp

from app.domain.enums import RoleName
from tests.conftest import create_employee, login_as


async def test_totp_setup_confirm_and_status_flow(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r_setup = await client.post("/api/v1/auth/2fa/setup", headers=owner_auth)
    assert r_setup.status_code == 200
    body = r_setup.json()
    assert "secret" in body
    assert body["provisioningUri"].startswith("otpauth://totp/")

    r_status_before = await client.get("/api/v1/auth/2fa/status", headers=owner_auth)
    assert r_status_before.json() == {"enabled": False}

    code = pyotp.TOTP(body["secret"]).now()
    r_confirm = await client.post(
        "/api/v1/auth/2fa/confirm", json={"code": code}, headers=owner_auth
    )
    assert r_confirm.status_code == 204

    r_status_after = await client.get("/api/v1/auth/2fa/status", headers=owner_auth)
    assert r_status_after.json() == {"enabled": True}


async def test_totp_confirm_with_wrong_code_rejected(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    await client.post("/api/v1/auth/2fa/setup", headers=owner_auth)
    r = await client.post("/api/v1/auth/2fa/confirm", json={"code": "000000"}, headers=owner_auth)
    assert r.status_code == 401

    r_status = await client.get("/api/v1/auth/2fa/status", headers=owner_auth)
    assert r_status.json() == {"enabled": False}


async def test_setup_twice_without_disable_rejected(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r1 = await client.post("/api/v1/auth/2fa/setup", headers=owner_auth)
    code = pyotp.TOTP(r1.json()["secret"]).now()
    await client.post("/api/v1/auth/2fa/confirm", json={"code": code}, headers=owner_auth)

    r2 = await client.post("/api/v1/auth/2fa/setup", headers=owner_auth)
    assert r2.status_code == 401


async def _enable_totp_for(client: httpx.AsyncClient, auth_headers: dict) -> str:
    r_setup = await client.post("/api/v1/auth/2fa/setup", headers=auth_headers)
    secret = r_setup.json()["secret"]
    code = pyotp.TOTP(secret).now()
    r_confirm = await client.post(
        "/api/v1/auth/2fa/confirm", json={"code": code}, headers=auth_headers
    )
    assert r_confirm.status_code == 204
    return secret


async def test_login_with_2fa_enabled_requires_totp_step(client: httpx.AsyncClient) -> None:
    """Волна 3, п.B.4: логин с включённой 2FA — двухшаговый (пароль, затем код)."""
    await create_employee(
        full_name="Secure Admin",
        login="secure.admin",
        password="SecurePass!23",
        role=RoleName.ADMINISTRATOR,
    )
    auth = await login_as(client, "secure.admin", "SecurePass!23")
    secret = await _enable_totp_for(client, auth)

    r_login = await client.post(
        "/api/v1/auth/login", json={"login": "secure.admin", "password": "SecurePass!23"}
    )
    assert r_login.status_code == 200
    body = r_login.json()
    assert body["requiresTotp"] is True
    assert body["ok"] is False
    assert "mfaToken" in body
    assert "tokens" not in body

    code = pyotp.TOTP(secret).now()
    r_verify = await client.post(
        "/api/v1/auth/2fa/verify", json={"mfaToken": body["mfaToken"], "code": code}
    )
    assert r_verify.status_code == 200
    verify_body = r_verify.json()
    assert verify_body["ok"] is True
    assert "accessToken" in verify_body["tokens"]


async def test_login_2fa_verify_with_wrong_code_rejected(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Secure Admin 2",
        login="secure.admin2",
        password="SecurePass!23",
        role=RoleName.ADMINISTRATOR,
    )
    auth = await login_as(client, "secure.admin2", "SecurePass!23")
    await _enable_totp_for(client, auth)

    r_login = await client.post(
        "/api/v1/auth/login", json={"login": "secure.admin2", "password": "SecurePass!23"}
    )
    mfa_token = r_login.json()["mfaToken"]

    r_verify = await client.post(
        "/api/v1/auth/2fa/verify", json={"mfaToken": mfa_token, "code": "000000"}
    )
    assert r_verify.status_code == 401


async def test_mfa_pending_token_cannot_be_used_as_access_token(
    client: httpx.AsyncClient,
) -> None:
    """Волна 3, п.B.4: mfa_token — отдельный тип токена, не access и не refresh."""
    await create_employee(
        full_name="Secure Admin 3",
        login="secure.admin3",
        password="SecurePass!23",
        role=RoleName.ADMINISTRATOR,
    )
    auth = await login_as(client, "secure.admin3", "SecurePass!23")
    await _enable_totp_for(client, auth)

    r_login = await client.post(
        "/api/v1/auth/login", json={"login": "secure.admin3", "password": "SecurePass!23"}
    )
    mfa_token = r_login.json()["mfaToken"]

    r = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {mfa_token}"})
    assert r.status_code == 401


async def test_disable_totp_requires_correct_password(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    await _enable_totp_for(client, owner_auth)

    r_wrong = await client.post(
        "/api/v1/auth/2fa/disable", json={"password": "wrong-password"}, headers=owner_auth
    )
    assert r_wrong.status_code == 401
    assert (await client.get("/api/v1/auth/2fa/status", headers=owner_auth)).json() == {
        "enabled": True
    }

    r_ok = await client.post(
        "/api/v1/auth/2fa/disable", json={"password": "OwnerPass!23"}, headers=owner_auth
    )
    assert r_ok.status_code == 204
    assert (await client.get("/api/v1/auth/2fa/status", headers=owner_auth)).json() == {
        "enabled": False
    }


async def test_login_after_disabling_2fa_no_longer_requires_totp(
    client: httpx.AsyncClient,
) -> None:
    await create_employee(
        full_name="Secure Admin 4",
        login="secure.admin4",
        password="SecurePass!23",
        role=RoleName.ADMINISTRATOR,
    )
    auth = await login_as(client, "secure.admin4", "SecurePass!23")
    await _enable_totp_for(client, auth)
    await client.post("/api/v1/auth/2fa/disable", json={"password": "SecurePass!23"}, headers=auth)

    r_login = await client.post(
        "/api/v1/auth/login", json={"login": "secure.admin4", "password": "SecurePass!23"}
    )
    assert r_login.status_code == 200
    body = r_login.json()
    assert body.get("requiresTotp", False) is False
    assert "accessToken" in body["tokens"]
