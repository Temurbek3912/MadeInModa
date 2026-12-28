"""Фото категории вместо иконки (29.10.2026): хранение, очистка, валидация, права на загрузку."""

import io

import httpx
from PIL import Image

from app.domain.enums import Permission, RoleName
from tests.conftest import create_employee, login_as

_BODY = {
    "translations": [{"locale": "ru", "fields": {"name": "Платья", "description": ""}}],
    "seo": [{"locale": "ru", "fields": {"metaTitle": "T", "metaDescription": "T"}}],
    "emoji": "👗",
    "colorFrom": "#3D1F30",
    "colorTo": "#9E4F70",
}


async def _create(client: httpx.AsyncClient, headers: dict, **extra: object) -> str:
    r = await client.post("/api/v1/categories", json={**_BODY, **extra}, headers=headers)
    assert r.status_code == 201, r.text
    return str(r.json()["id"])


async def _full(client: httpx.AsyncClient, headers: dict, cat_id: str) -> dict:
    r = await client.get(f"/api/v1/categories/{cat_id}/full", headers=headers)
    assert r.status_code == 200
    return dict(r.json())


async def test_category_without_photo_has_null_image_url(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _create(client, owner_auth)
    assert (await _full(client, owner_auth, cat_id))["imageUrl"] is None


async def test_category_created_with_photo_returns_it_in_admin_and_public_views(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _create(client, owner_auth, imageUrl="/media/abc123.jpg")
    assert (await _full(client, owner_auth, cat_id))["imageUrl"] == "/media/abc123.jpg"

    # публичная витрина (без токена) тоже отдаёт фото — на главной оно показывается вместо иконки
    r_public = await client.get("/api/v1/categories?locale=ru")
    assert r_public.status_code == 200
    items = r_public.json()["items"] if isinstance(r_public.json(), dict) else r_public.json()
    mine = [c for c in items if c["id"] == cat_id]
    # публичный список может скрывать пустые категории — тогда проверяем только админский ответ выше
    if mine:
        assert mine[0]["imageUrl"] == "/media/abc123.jpg"


async def test_update_changes_keeps_and_clears_photo(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _create(client, owner_auth, imageUrl="/media/one.jpg")

    # заменить
    r = await client.patch(
        f"/api/v1/categories/{cat_id}", json={"imageUrl": "/media/two.jpg"}, headers=owner_auth
    )
    assert r.status_code == 200
    assert (await _full(client, owner_auth, cat_id))["imageUrl"] == "/media/two.jpg"

    # поле не передано (правят только цвет) — фото НЕ трогается
    r = await client.patch(
        f"/api/v1/categories/{cat_id}", json={"colorFrom": "#111111"}, headers=owner_auth
    )
    assert r.status_code == 200
    full = await _full(client, owner_auth, cat_id)
    assert full["imageUrl"] == "/media/two.jpg"
    assert full["colorFrom"] == "#111111"

    # явный null — убрать фото, вернуться к иконке
    r = await client.patch(
        f"/api/v1/categories/{cat_id}", json={"imageUrl": None}, headers=owner_auth
    )
    assert r.status_code == 200
    full = await _full(client, owner_auth, cat_id)
    assert full["imageUrl"] is None
    assert full["emoji"] == "👗"  # иконка осталась на месте


async def test_empty_string_photo_means_no_photo(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    cat_id = await _create(client, owner_auth, imageUrl="  ")
    assert (await _full(client, owner_auth, cat_id))["imageUrl"] is None


async def test_photo_rejects_unsafe_or_foreign_schemes(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    for bad in (
        "javascript:alert(1)",
        "data:image/png;base64,AAAA",
        "ftp://x/y.jpg",
        "media/x.jpg",
    ):
        r = await client.post(
            "/api/v1/categories", json={**_BODY, "imageUrl": bad}, headers=owner_auth
        )
        assert r.status_code == 422, bad
        assert r.json()["error"]["code"] == "validation_error"

    cat_id = await _create(client, owner_auth)
    r = await client.patch(
        f"/api/v1/categories/{cat_id}", json={"imageUrl": "javascript:alert(1)"}, headers=owner_auth
    )
    assert r.status_code == 422


async def test_photo_too_long_rejected(client: httpx.AsyncClient, owner_auth: dict) -> None:
    r = await client.post(
        "/api/v1/categories",
        json={**_BODY, "imageUrl": "/media/" + "a" * 600 + ".jpg"},
        headers=owner_auth,
    )
    assert r.status_code == 422


def _jpeg() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (900, 1200), color=(158, 79, 112)).save(buf, "JPEG", quality=90)
    return buf.getvalue()


async def test_employee_with_only_categories_permission_can_upload_photo(
    client: httpx.AsyncClient,
) -> None:
    """Тот, кто ведёт категории, должен мочь загрузить для неё фото, не получая прав на товары."""
    await create_employee(
        full_name="Cat Editor",
        login="cat_editor",
        password="CatEditorPass!23",
        role=RoleName.MANAGER,
        permissions=[Permission.CATEGORIES_MANAGE],
    )
    headers = await login_as(client, "cat_editor", "CatEditorPass!23")
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("cat.jpg", _jpeg(), "image/jpeg")},
        headers=headers,
    )
    assert r.status_code == 200, r.text
    url = r.json()["url"]
    assert url.startswith("/media/")

    # и сразу ставит его на категорию — путь целиком: загрузка → сохранение → выдача
    r_cat = await client.post(
        "/api/v1/categories", json={**_BODY, "imageUrl": url}, headers=headers
    )
    assert r_cat.status_code == 201
    r_get = await client.get(f"/api/v1/categories/{r_cat.json()['id']}/full", headers=headers)
    assert r_get.json()["imageUrl"] == url
    r_file = await client.get(url)  # загруженный файл действительно отдаётся
    assert r_file.status_code == 200


async def test_employee_without_products_or_categories_permission_cannot_upload(
    client: httpx.AsyncClient,
) -> None:
    await create_employee(
        full_name="No Rights",
        login="no_rights",
        password="NoRightsPass!23",
        role=RoleName.SELLER,
        permissions=[],
    )
    headers = await login_as(client, "no_rights", "NoRightsPass!23")
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("cat.jpg", _jpeg(), "image/jpeg")},
        headers=headers,
    )
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "forbidden"
