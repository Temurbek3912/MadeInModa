"""
Тесты привязки клиентского Telegram-бота — 2026-08-11, Telegram-интеграция
(по запросу владельца). verify_google_id_token подменяется тем же
способом, что и в test_customer_auth.py — не бьём в реальный Google.
"""

from __future__ import annotations

import httpx

from app.core.config import settings
from app.repositories.interfaces.customer_repository import GoogleProfile


def _fake_verify(sub: str = "google-sub-tg-1", email: str = "tg-customer@example.com"):
    def _verify(id_token_str: str, *, client_id: str) -> GoogleProfile:
        return GoogleProfile(sub=sub, email=email, full_name="Тест Клиентов", avatar_url=None)

    return _verify


async def _sign_in_customer(client: httpx.AsyncClient, monkeypatch, sub: str) -> dict[str, str]:
    import app.services.customer_auth_service as svc

    monkeypatch.setattr(svc, "verify_google_id_token", _fake_verify(sub=sub))
    r = await client.post("/api/v1/auth/customer/google", json={"idToken": "fake"})
    assert r.status_code == 200
    access_token = r.json()["tokens"]["accessToken"]
    return {"Authorization": f"Bearer {access_token}"}


async def test_customer_me_shows_telegram_not_connected_by_default(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    headers = await _sign_in_customer(client, monkeypatch, "google-sub-tg-2")
    r = await client.get("/api/v1/auth/customer/me", headers=headers)
    assert r.status_code == 200
    assert r.json()["telegramConnected"] is False


async def test_get_telegram_link_requires_auth(client: httpx.AsyncClient) -> None:
    r = await client.post("/api/v1/auth/customer/telegram-link")
    assert r.status_code == 403


async def test_get_telegram_link_returns_deep_link_with_bot_username(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "CUSTOMER_TELEGRAM_BOT_USERNAME", "MadeInModaBot")
    headers = await _sign_in_customer(client, monkeypatch, "google-sub-tg-3")

    r = await client.post("/api/v1/auth/customer/telegram-link", headers=headers)
    assert r.status_code == 200
    deep_link = r.json()["deepLink"]
    assert deep_link.startswith("https://t.me/MadeInModaBot?start=")
    token = deep_link.split("start=")[1]
    assert len(token) > 10  # не пустой и не тривиальный


async def test_webhook_rejects_missing_or_wrong_secret(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "CUSTOMER_TELEGRAM_WEBHOOK_SECRET", "correct-secret")

    no_header = await client.post(
        "/api/v1/telegram/webhook/customer",
        json={"update_id": 1, "message": {"text": "/start x", "chat": {"id": 111}}},
    )
    assert no_header.status_code == 403

    wrong_header = await client.post(
        "/api/v1/telegram/webhook/customer",
        json={"update_id": 1, "message": {"text": "/start x", "chat": {"id": 111}}},
        headers={"X-Telegram-Bot-Api-Secret-Token": "wrong"},
    )
    assert wrong_header.status_code == 403


async def test_webhook_links_customer_on_valid_start_token(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "CUSTOMER_TELEGRAM_WEBHOOK_SECRET", "correct-secret")
    headers = await _sign_in_customer(client, monkeypatch, "google-sub-tg-4")

    link_resp = await client.post("/api/v1/auth/customer/telegram-link", headers=headers)
    token = link_resp.json()["deepLink"].split("start=")[1]

    webhook_resp = await client.post(
        "/api/v1/telegram/webhook/customer",
        json={
            "update_id": 42,
            "message": {"text": f"/start {token}", "chat": {"id": 987654321}},
        },
        headers={"X-Telegram-Bot-Api-Secret-Token": "correct-secret"},
    )
    assert webhook_resp.status_code == 200

    me = await client.get("/api/v1/auth/customer/me", headers=headers)
    assert me.json()["telegramConnected"] is True


async def test_webhook_ignores_unknown_token_without_error(
    client: httpx.AsyncClient, monkeypatch
) -> None:
    """Токен не найден (протух/выдуман) — вебхук не падает, просто ничего не привязывает."""
    monkeypatch.setattr(settings, "CUSTOMER_TELEGRAM_WEBHOOK_SECRET", "correct-secret")

    r = await client.post(
        "/api/v1/telegram/webhook/customer",
        json={"update_id": 1, "message": {"text": "/start nonexistent-token", "chat": {"id": 1}}},
        headers={"X-Telegram-Bot-Api-Secret-Token": "correct-secret"},
    )
    assert r.status_code == 200


async def test_webhook_ignores_non_start_messages(client: httpx.AsyncClient, monkeypatch) -> None:
    monkeypatch.setattr(settings, "CUSTOMER_TELEGRAM_WEBHOOK_SECRET", "correct-secret")

    r = await client.post(
        "/api/v1/telegram/webhook/customer",
        json={"update_id": 1, "message": {"text": "Привет!", "chat": {"id": 1}}},
        headers={"X-Telegram-Bot-Api-Secret-Token": "correct-secret"},
    )
    assert r.status_code == 200
