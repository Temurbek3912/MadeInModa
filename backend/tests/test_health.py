"""Smoke-тесты: базовая работоспособность приложения и тестовой инфраструктуры."""

import httpx


async def test_health_check(client: httpx.AsyncClient) -> None:
    r = await client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


async def test_readiness_check_reports_database_and_redis_ok(client: httpx.AsyncClient) -> None:
    """Волна 2, п.2.4: /ready реально проверяет соединение с Postgres и Redis."""
    r = await client.get("/api/v1/ready")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ready"
    assert body["checks"] == {"database": "ok", "redis": "ok"}


async def test_openapi_schema_generates(client: httpx.AsyncClient) -> None:
    r = await client.get("/openapi.json")
    assert r.status_code == 200
    assert "/api/v1/auth/login" in r.json()["paths"]


async def test_unknown_route_returns_unified_404(client: httpx.AsyncClient) -> None:
    r = await client.get("/api/v1/this-route-does-not-exist")
    assert r.status_code == 404
    body = r.json()
    assert "error" in body
    assert "code" in body["error"]
    assert "message" in body["error"]
