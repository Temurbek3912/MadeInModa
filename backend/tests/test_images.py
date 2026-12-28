"""Image upload: RBAC, ресайз, конвертация в RGB JPEG, валидация по реальному содержимому."""

import io

import httpx
from PIL import Image


def _make_jpeg_bytes(width: int, height: int) -> bytes:
    img = Image.new("RGB", (width, height), color=(200, 50, 100))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=95)
    return buf.getvalue()


def _make_rgba_png_bytes(width: int, height: int) -> bytes:
    img = Image.new("RGBA", (width, height), color=(50, 200, 100, 128))
    buf = io.BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


async def test_seller_forbidden_from_uploading(
    client: httpx.AsyncClient, seller_auth: dict
) -> None:
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("photo.jpg", _make_jpeg_bytes(100, 100), "image/jpeg")},
        headers=seller_auth,
    )
    assert r.status_code == 403


async def test_unauthenticated_upload_rejected(client: httpx.AsyncClient) -> None:
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("photo.jpg", _make_jpeg_bytes(100, 100), "image/jpeg")},
    )
    assert r.status_code == 403


async def test_large_image_resized_to_max_dimension(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    content = _make_jpeg_bytes(2000, 1500)
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("my photo.jpg", content, "image/jpeg")},
        headers=owner_auth,
    )
    assert r.status_code == 200
    result = r.json()
    assert result["width"] == 1200
    assert result["height"] == 900  # пропорция сохранена
    assert result["alt"] == "my photo"
    assert result["url"].endswith(".jpg")


async def test_uploaded_file_is_actually_servable(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    content = _make_jpeg_bytes(2000, 1500)
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("photo.jpg", content, "image/jpeg")},
        headers=owner_auth,
    )
    url_path = r.json()["url"].replace("http://testserver", "")
    r2 = await client.get(url_path)
    assert r2.status_code == 200
    assert r2.headers["content-type"] == "image/jpeg"

    served = Image.open(io.BytesIO(r2.content))
    assert served.size == (1200, 900)


async def test_upload_generates_srcset_with_jpeg_and_webp_variants(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    Волна 3, п.C.3: большое изображение (2000x1500) — брейкпоинты
    400/800/1200, каждый в JPEG И WebP; 1200 не дублируется отдельно
    (уже покрыт основным вариантом url/width/height).
    """
    content = _make_jpeg_bytes(2000, 1500)
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("photo.jpg", content, "image/jpeg")},
        headers=owner_auth,
    )
    assert r.status_code == 200
    srcset = r.json()["srcset"]
    widths = sorted(e["width"] for e in srcset)
    assert widths == [400, 800, 1200]
    for entry in srcset:
        assert entry["url"].endswith(".jpg")
        assert entry["urlWebp"].endswith(".webp")
    # ширина 1200 в srcset совпадает с основным вариантом ответа
    primary_entry = next(e for e in srcset if e["width"] == 1200)
    assert primary_entry["url"] == r.json()["url"]


async def test_small_image_srcset_has_only_original_size_no_upscale(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 3, п.C.3: изображение меньше всех брейкпоинтов — одна запись, без апскейла."""
    content = _make_jpeg_bytes(300, 200)
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("small.jpg", content, "image/jpeg")},
        headers=owner_auth,
    )
    assert r.status_code == 200
    body = r.json()
    assert body["width"] == 300
    assert len(body["srcset"]) == 1
    assert body["srcset"][0]["width"] == 300


async def test_srcset_variant_urls_are_actually_servable(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    content = _make_jpeg_bytes(2000, 1500)
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("photo.jpg", content, "image/jpeg")},
        headers=owner_auth,
    )
    srcset = r.json()["srcset"]
    smallest = min(srcset, key=lambda e: e["width"])

    jpeg_path = smallest["url"].replace("http://testserver", "")
    r_jpeg = await client.get(jpeg_path)
    assert r_jpeg.status_code == 200
    assert r_jpeg.headers["content-type"] == "image/jpeg"
    served_jpeg = Image.open(io.BytesIO(r_jpeg.content))
    assert served_jpeg.size[0] == smallest["width"]

    webp_path = smallest["urlWebp"].replace("http://testserver", "")
    r_webp = await client.get(webp_path)
    assert r_webp.status_code == 200
    assert r_webp.headers["content-type"] == "image/webp"
    served_webp = Image.open(io.BytesIO(r_webp.content))
    assert served_webp.size[0] == smallest["width"]


async def test_product_persists_and_returns_srcset(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Волна 3, п.C.3: srcset при создании товара сохраняется и возвращается обратно."""
    upload_content = _make_jpeg_bytes(2000, 1500)
    upload_r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("photo.jpg", upload_content, "image/jpeg")},
        headers=owner_auth,
    )
    uploaded = upload_r.json()

    cat_resp = await client.post(
        "/api/v1/categories",
        json={
            "translations": [{"locale": "ru", "fields": {"name": "Обувь", "description": ""}}],
            "seo": [{"locale": "ru", "fields": {"metaTitle": "О", "metaDescription": "О"}}],
            "emoji": "👟",
            "colorFrom": "#000",
            "colorTo": "#fff",
        },
        headers=owner_auth,
    )
    cat_id = cat_resp.json()["id"]

    prod_resp = await client.post(
        "/api/v1/products?locale=ru",
        json={
            "translations": [{"locale": "ru", "fields": {"name": "Кроссовки", "description": ""}}],
            "seo": [{"locale": "ru", "fields": {"metaTitle": "К", "metaDescription": "К"}}],
            "brand": "Made in Moda",
            "categoryId": cat_id,
            "basePrice": 500000,
            "status": "active",
            "isNew": False,
            "isFeatured": False,
            "season": "all",
            "images": [
                {"url": uploaded["url"], "alt": uploaded["alt"], "srcset": uploaded["srcset"]}
            ],
            "variants": [
                {
                    "size": "42",
                    "colorName": "Черный",
                    "colorHex": "#000000",
                    "price": 500000,
                    "stock": 10,
                }
            ],
        },
        headers=owner_auth,
    )
    assert prod_resp.status_code == 201
    product = prod_resp.json()
    assert sorted(e["width"] for e in product["images"][0]["srcset"]) == [400, 800, 1200]

    r_get = await client.get(f"/api/v1/products/{product['slug']}?locale=ru")
    assert sorted(e["width"] for e in r_get.json()["images"][0]["srcset"]) == [400, 800, 1200]


async def test_small_image_not_upscaled(client: httpx.AsyncClient, owner_auth: dict) -> None:
    content = _make_jpeg_bytes(400, 300)
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("small.jpg", content, "image/jpeg")},
        headers=owner_auth,
    )
    assert r.json()["width"] == 400
    assert r.json()["height"] == 300


async def test_rgba_png_converted_to_rgb_jpeg(client: httpx.AsyncClient, owner_auth: dict) -> None:
    content = _make_rgba_png_bytes(400, 300)
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("alpha.png", content, "image/png")},
        headers=owner_auth,
    )
    assert r.status_code == 200
    url_path = r.json()["url"].replace("http://testserver", "")
    r2 = await client.get(url_path)
    served = Image.open(io.BytesIO(r2.content))
    assert served.mode == "RGB"


async def test_non_image_content_rejected_by_real_content_check(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    fake_content = b"this is not an image at all, just plain text pretending to be one"
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("fake.jpg", fake_content, "image/jpeg")},
        headers=owner_auth,
    )
    assert r.status_code == 422
    body = r.json()
    assert "error" in body and "code" in body["error"]


async def test_oversized_file_rejected(client: httpx.AsyncClient, owner_auth: dict) -> None:
    oversized = b"X" * (16 * 1024 * 1024)
    r = await client.post(
        "/api/v1/images/upload",
        files={"file": ("big.jpg", oversized, "image/jpeg")},
        headers=owner_auth,
    )
    assert r.status_code == 422
