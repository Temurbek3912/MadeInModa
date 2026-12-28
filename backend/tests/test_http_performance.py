"""HTTP-оптимизации (10.11.2026): gzip только для API и вечный кэш для /media.

См. `_ApiGZipMiddleware` и `_ImmutableStaticFiles` в app/main.py.
"""

from __future__ import annotations

import os
from pathlib import Path

import httpx
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.routing import Route
from starlette.types import ASGIApp

from app.core.config import settings
from app.main import _ApiGZipMiddleware


def _mini_app() -> ASGIApp:
    """Мини-приложение с тем же middleware: без БД, ответы известного размера."""

    async def big(_: Request) -> Response:
        return JSONResponse({"items": ["платье из шёлка"] * 400})

    async def small(_: Request) -> Response:
        return JSONResponse({"ok": True})

    async def media(_: Request) -> Response:
        return Response(b"x" * 5000, media_type="image/jpeg")

    inner = Starlette(
        routes=[
            Route("/api/v1/big", big),
            Route("/api/v1/small", small),
            Route("/media/photo.jpg", media),
        ]
    )
    return _ApiGZipMiddleware(inner, api_prefix="/api/v1")


async def test_large_api_json_is_gzipped_and_identical() -> None:
    transport = httpx.ASGITransport(app=_mini_app())
    async with httpx.AsyncClient(transport=transport, base_url="http://t") as c:
        plain = await c.get("/api/v1/big", headers={"Accept-Encoding": "identity"})
        packed = await c.get("/api/v1/big", headers={"Accept-Encoding": "gzip"})
    assert plain.status_code == packed.status_code == 200
    assert "content-encoding" not in plain.headers
    assert packed.headers.get("content-encoding") == "gzip"
    assert "accept-encoding" in packed.headers.get("vary", "").lower()
    assert packed.json() == plain.json()
    # сжатый ответ действительно меньше (httpx распаковывает тело, поэтому смотрим content-length)
    assert int(packed.headers["content-length"]) < len(plain.content) / 3


async def test_small_api_json_and_media_are_not_gzipped() -> None:
    transport = httpx.ASGITransport(app=_mini_app())
    async with httpx.AsyncClient(transport=transport, base_url="http://t") as c:
        small = await c.get("/api/v1/small", headers={"Accept-Encoding": "gzip"})
        photo = await c.get("/media/photo.jpg", headers={"Accept-Encoding": "gzip"})
    assert "content-encoding" not in small.headers  # короче порога
    assert "content-encoding" not in photo.headers  # вне префикса API — уже сжатые фото не жмём
    assert len(photo.content) == 5000


async def test_real_app_does_not_gzip_tiny_responses(client: httpx.AsyncClient) -> None:
    """Страховка порядка слоёв: SlowAPIMiddleware превращает тело в поток, и если gzip окажется
    СНАРУЖИ него, Starlette начнёт жать даже 55-байтный /health (порог minimum_size перестаёт
    работать). Поэтому gzip зарегистрирован первым (внутренним) — см. create_app()."""
    r = await client.get(f"{settings.API_V1_PREFIX}/health", headers={"Accept-Encoding": "gzip"})
    assert r.status_code == 200
    assert "content-encoding" not in r.headers


async def test_media_has_immutable_cache_and_is_not_gzipped(client: httpx.AsyncClient) -> None:
    """Загруженные файлы (имена — uuid) кэшируются навсегда; уже сжатые фото gzip не трогает."""
    media_root = Path(os.environ["MEDIA_ROOT"])
    media_root.mkdir(parents=True, exist_ok=True)
    name = "perf-test-0123456789abcdef.jpg"
    (media_root / name).write_bytes(os.urandom(4096))
    try:
        r = await client.get(f"/media/{name}", headers={"Accept-Encoding": "gzip"})
        assert r.status_code == 200
        assert r.headers["cache-control"] == "public, max-age=31536000, immutable"
        assert "content-encoding" not in r.headers
        assert len(r.content) == 4096
    finally:
        (media_root / name).unlink(missing_ok=True)


async def test_missing_media_is_404_without_immutable_cache(client: httpx.AsyncClient) -> None:
    """Кэшировать вечно можно только существующий файл, а не ответ 404."""
    r = await client.get("/media/no-such-file-0123456789.jpg")
    assert r.status_code == 404
    assert "immutable" not in r.headers.get("cache-control", "")
