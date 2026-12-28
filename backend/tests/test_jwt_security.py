"""JWT: подделка подписи, алгоритмическая атака, истёкшие токены, type confusion."""

from datetime import UTC, datetime, timedelta

import httpx
import jwt as pyjwt

from app.core.config import settings
from app.domain.enums import RoleName
from tests.conftest import create_employee, owner_login_as


async def test_tampered_signature_rejected(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Owner", login="owner_jwt", password="Pass!234", role=RoleName.OWNER
    )
    auth = await owner_login_as(client, "owner_jwt", "Pass!234")
    token = auth["Authorization"].split(" ")[1]

    parts = token.split(".")
    tampered = parts[0] + "." + parts[1] + "." + "tamperedSignatureXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
    r = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tampered}"})
    assert r.status_code == 401


async def test_alg_none_forgery_rejected(client: httpx.AsyncClient) -> None:
    owner_id = await create_employee(
        full_name="Owner", login="owner_jwt2", password="Pass!234", role=RoleName.OWNER
    )
    forged = pyjwt.encode(
        {
            "type": "access",
            "sub": str(owner_id),
            "full_name": "x",
            "role": "owner",
            "is_owner": True,
            "permissions": [],
            "store_id": None,
            "iat": datetime.now(UTC),
            "exp": datetime.now(UTC) + timedelta(minutes=5),
        },
        key="",
        algorithm="none",
    )
    r = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {forged}"})
    assert r.status_code == 401


async def test_wrong_secret_rejected(client: httpx.AsyncClient) -> None:
    owner_id = await create_employee(
        full_name="Owner", login="owner_jwt3", password="Pass!234", role=RoleName.OWNER
    )
    forged = pyjwt.encode(
        {
            "type": "access",
            "sub": str(owner_id),
            "full_name": "x",
            "role": "owner",
            "is_owner": True,
            "permissions": [],
            "store_id": None,
            "iat": datetime.now(UTC),
            "exp": datetime.now(UTC) + timedelta(minutes=5),
        },
        key="a-completely-different-guessed-secret-that-is-long-enough",
        algorithm="HS256",
    )
    r = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {forged}"})
    assert r.status_code == 401


async def test_expired_token_rejected(client: httpx.AsyncClient) -> None:
    owner_id = await create_employee(
        full_name="Owner", login="owner_jwt4", password="Pass!234", role=RoleName.OWNER
    )
    expired = pyjwt.encode(
        {
            "type": "access",
            "sub": str(owner_id),
            "full_name": "x",
            "role": "owner",
            "is_owner": True,
            "permissions": [],
            "store_id": None,
            "iat": datetime.now(UTC) - timedelta(minutes=30),
            "exp": datetime.now(UTC) - timedelta(minutes=1),
        },
        key=settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    r = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert r.status_code == 401


async def test_refresh_token_rejected_as_access_token(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Owner", login="owner_jwt5", password="Pass!234", role=RoleName.OWNER
    )
    login_resp = await client.post(
        "/api/v1/auth/owner-login", json={"login": "owner_jwt5", "password": "Pass!234"}
    )
    refresh_token = login_resp.json()["tokens"]["refreshToken"]

    r = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {refresh_token}"})
    assert r.status_code == 401


async def test_access_token_rejected_as_refresh_token(client: httpx.AsyncClient) -> None:
    await create_employee(
        full_name="Owner", login="owner_jwt6", password="Pass!234", role=RoleName.OWNER
    )
    auth = await owner_login_as(client, "owner_jwt6", "Pass!234")
    access_token = auth["Authorization"].split(" ")[1]

    r = await client.post("/api/v1/auth/refresh", json={"refreshToken": access_token})
    assert r.status_code == 401


async def test_forged_owner_claim_with_guessed_secret_cannot_escalate(
    client: httpx.AsyncClient,
) -> None:
    seller_id = await create_employee(
        full_name="Seller", login="seller_jwt", password="Pass!234", role=RoleName.SELLER
    )
    forged = pyjwt.encode(
        {
            "type": "access",
            "sub": str(seller_id),
            "full_name": "Seller",
            "role": "owner",
            "is_owner": True,
            "permissions": [],
            "store_id": None,
            "iat": datetime.now(UTC),
            "exp": datetime.now(UTC) + timedelta(minutes=15),
        },
        key="attacker-guessed-secret-but-also-long-enough-to-avoid-warnings",
        algorithm="HS256",
    )
    cat_body = {
        "translations": [{"locale": "ru", "fields": {"name": "X", "description": ""}}],
        "seo": [{"locale": "ru", "fields": {"metaTitle": "X", "metaDescription": "X"}}],
        "emoji": "🧪",
        "colorFrom": "#000",
        "colorTo": "#fff",
    }
    r = await client.post(
        "/api/v1/categories", json=cat_body, headers={"Authorization": f"Bearer {forged}"}
    )
    assert r.status_code == 401
