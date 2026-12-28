"""
Вход покупателей через Google (2026-07). verify_google_id_token не
вызывается по-настоящему (не бьём в реальный Google из тестов) —
подменяется через monkeypatch на уровне app.services.customer_auth_service
(там, где имя реально используется после `from ... import ...`, а не в
app.core.google_auth — иначе monkeypatch не подействует, см. семантику
Python-импортов).
"""

import httpx

from app.core.google_auth import GoogleTokenError
from app.domain.enums import RoleName
from app.repositories.interfaces.customer_repository import GoogleProfile
from tests.conftest import create_employee, owner_login_as


def _fake_verify(sub: str = "google-sub-1", email: str = "customer@example.com"):
    def _verify(id_token_str: str, *, client_id: str) -> GoogleProfile:
        return GoogleProfile(
            sub=sub,
            email=email,
            full_name="Тест Покупателев",
            avatar_url="https://example.com/pic.jpg",
        )

    return _verify


async def test_google_sign_in_creates_new_customer(client: httpx.AsyncClient, monkeypatch) -> None:
    import app.services.customer_auth_service as svc

    monkeypatch.setattr(svc, "verify_google_id_token", _fake_verify())

    r = await client.post("/api/v1/auth/customer/google", json={"idToken": "fake"})
    assert r.status_code == 200
    body = r.json()
    assert body["customer"]["email"] == "customer@example.com"
    assert body["customer"]["fullName"] == "Тест Покупателев"
    assert body["tokens"]["expiresIn"] > 0


async def test_google_sign_in_second_time_reuses_same_customer(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    import app.services.customer_auth_service as svc

    monkeypatch.setattr(svc, "verify_google_id_token", _fake_verify(sub="google-sub-2"))

    first = await client.post("/api/v1/auth/customer/google", json={"idToken": "fake"})
    second = await client.post("/api/v1/auth/customer/google", json={"idToken": "fake"})
    assert first.json()["customer"]["id"] == second.json()["customer"]["id"]


async def test_google_sign_in_invalid_token_rejected(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    import app.services.customer_auth_service as svc

    def _raise(id_token_str: str, *, client_id: str) -> GoogleProfile:
        raise GoogleTokenError("подпись невалидна")

    monkeypatch.setattr(svc, "verify_google_id_token", _raise)

    r = await client.post("/api/v1/auth/customer/google", json={"idToken": "garbage"})
    assert r.status_code == 401


async def test_customer_me_requires_valid_token(client: httpx.AsyncClient, monkeypatch) -> None:
    import app.services.customer_auth_service as svc

    monkeypatch.setattr(svc, "verify_google_id_token", _fake_verify(sub="google-sub-3"))

    signed_in = await client.post("/api/v1/auth/customer/google", json={"idToken": "fake"})
    access_token = signed_in.json()["tokens"]["accessToken"]

    ok = await client.get(
        "/api/v1/auth/customer/me", headers={"Authorization": f"Bearer {access_token}"}
    )
    assert ok.status_code == 200
    assert ok.json()["email"] == "customer@example.com"

    no_token = await client.get("/api/v1/auth/customer/me")
    assert no_token.status_code == 403


async def test_employee_token_cannot_be_used_as_customer_token(
    client: httpx.AsyncClient,
) -> None:
    """
    Ключевая проверка изоляции: employee access-токен (роль/права) должен
    быть ОТКЛОНЁН на customer-эндпоинте — именно ради этого customer-токены
    получили отдельный TokenType (CUSTOMER_ACCESS), а не переиспользовали
    ACCESS сотрудников (см. докстринг в app/core/security.py).
    """
    await create_employee(
        full_name="Owner", login="owner_iso", password="Correct!23", role=RoleName.OWNER
    )
    employee_auth = await owner_login_as(client, "owner_iso", "Correct!23")

    r = await client.get("/api/v1/auth/customer/me", headers=employee_auth)
    assert r.status_code == 401


async def test_customer_token_cannot_be_used_on_employee_endpoint(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    """Обратная проверка той же изоляции — customer-токен на employee-эндпоинте."""
    import app.services.customer_auth_service as svc

    monkeypatch.setattr(svc, "verify_google_id_token", _fake_verify(sub="google-sub-4"))

    signed_in = await client.post("/api/v1/auth/customer/google", json={"idToken": "fake"})
    access_token = signed_in.json()["tokens"]["accessToken"]

    r = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access_token}"})
    assert r.status_code == 401


async def test_customer_refresh_rotates_token(client: httpx.AsyncClient, monkeypatch) -> None:
    import app.services.customer_auth_service as svc

    monkeypatch.setattr(svc, "verify_google_id_token", _fake_verify(sub="google-sub-5"))

    signed_in = await client.post("/api/v1/auth/customer/google", json={"idToken": "fake"})
    old_refresh = signed_in.json()["tokens"]["refreshToken"]

    refreshed = await client.post(
        "/api/v1/auth/customer/refresh", json={"refreshToken": old_refresh}
    )
    assert refreshed.status_code == 200
    assert refreshed.json()["tokens"]["refreshToken"] != old_refresh

    # Старый refresh-токен отозван ротацией — повторное использование должно отклоняться.
    reused = await client.post("/api/v1/auth/customer/refresh", json={"refreshToken": old_refresh})
    assert reused.status_code == 401


async def test_customer_logout_revokes_refresh_token(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    import app.services.customer_auth_service as svc

    monkeypatch.setattr(svc, "verify_google_id_token", _fake_verify(sub="google-sub-6"))

    signed_in = await client.post("/api/v1/auth/customer/google", json={"idToken": "fake"})
    refresh_token = signed_in.json()["tokens"]["refreshToken"]

    logout = await client.post("/api/v1/auth/customer/logout", json={"refreshToken": refresh_token})
    assert logout.status_code == 204

    r = await client.post("/api/v1/auth/customer/refresh", json={"refreshToken": refresh_token})
    assert r.status_code == 401
