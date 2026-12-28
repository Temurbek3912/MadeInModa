"""
Тесты для GET/PATCH /api/v1/site-theme — 2026-08-11, фаза "сезоны" (п.B1).

calculate_calendar_season() импортируется напрямую и используется как
oracle для "какой сезон должен быть сейчас" — тест не хардкодит "лето",
чтобы не сломаться в другой день года, когда тесты реально запустят.
"""

from __future__ import annotations

from datetime import UTC, datetime

import httpx

from app.services.site_theme_service import calculate_calendar_season


async def test_get_site_theme_is_public_and_reflects_calendar_season(
    client: httpx.AsyncClient,
) -> None:
    """Публичный — без токена, свежая БД — режим 'auto', override не задан."""
    r = await client.get("/api/v1/site-theme")
    assert r.status_code == 200
    body = r.json()
    assert body["seasonMode"] == "auto"
    assert body["seasonOverride"] is None
    assert body["activeSeason"] == calculate_calendar_season(datetime.now(UTC)).value


async def test_patch_site_theme_requires_auth(client: httpx.AsyncClient) -> None:
    """
    2026-08-11: FastAPI `HTTPBearer` (auto_error=True, дефолт) при ПОЛНОСТЬЮ
    отсутствующем заголовке Authorization сам поднимает 403 ("Not
    authenticated"), ещё до того, как запрос доходит до собственной
    проверки токена в приложении — 401 в этом проекте означает "токен
    есть, но невалиден/просрочен", а не "токена нет вообще". Совпадает с
    тем, что уже проверяют другие тесты на права доступа (403), см. напр.
    test_seller_forbidden_from_viewing_orders в test_orders.py.
    """
    r = await client.patch("/api/v1/site-theme", json={"seasonOverride": "winter"})
    assert r.status_code == 403


async def test_patch_site_theme_requires_settings_manage(
    client: httpx.AsyncClient, seller_auth: dict
) -> None:
    """У продавца нет SETTINGS_MANAGE (см. RoleName.SELLER в employee.py) — 403, не 401."""
    r = await client.patch(
        "/api/v1/site-theme", json={"seasonOverride": "winter"}, headers=seller_auth
    )
    assert r.status_code == 403


async def test_patch_site_theme_sets_manual_override_and_persists(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    Проверяем не только эхо в ответе PATCH, но и отдельным GET (без токена,
    как реально читает витрина) — что изменение действительно сохранилось
    в БД, а не только вернулось в теле ответа.
    """
    r = await client.patch(
        "/api/v1/site-theme", json={"seasonOverride": "winter"}, headers=owner_auth
    )
    assert r.status_code == 200
    body = r.json()
    assert body["seasonMode"] == "manual"
    assert body["activeSeason"] == "winter"
    assert body["seasonOverride"] == "winter"

    r2 = await client.get("/api/v1/site-theme")
    assert r2.status_code == 200
    body2 = r2.json()
    assert body2["seasonMode"] == "manual"
    assert body2["activeSeason"] == "winter"
    assert body2["seasonOverride"] == "winter"


async def test_patch_site_theme_null_resets_to_auto(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    await client.patch("/api/v1/site-theme", json={"seasonOverride": "winter"}, headers=owner_auth)

    r = await client.patch("/api/v1/site-theme", json={"seasonOverride": None}, headers=owner_auth)
    assert r.status_code == 200
    body = r.json()
    assert body["seasonMode"] == "auto"
    assert body["seasonOverride"] is None
    assert body["activeSeason"] == calculate_calendar_season(datetime.now(UTC)).value


async def test_patch_site_theme_all_means_default_mode(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """
    2026-08-11: `Season.ALL` — не запрещённое значение, а третий режим
    "дефолтное оформление" (нейтральный вид, подходящий любому сезону —
    тот же смысл, что у Product.season='all', см. докстринг
    SiteThemeUpdateInput). Отдельно от 'auto' и от 'manual' с конкретным
    сезоном — проверяем все три режима различимы в ответе.
    """
    r = await client.patch("/api/v1/site-theme", json={"seasonOverride": "all"}, headers=owner_auth)
    assert r.status_code == 200
    body = r.json()
    assert body["seasonMode"] == "default"
    assert body["activeSeason"] == "all"
    assert body["seasonOverride"] == "all"


# --- Phase D: музыка ---


async def test_patch_site_theme_music_requires_settings_manage(
    client: httpx.AsyncClient, seller_auth: dict
) -> None:
    r = await client.patch(
        "/api/v1/site-theme/music",
        json={"season": "winter", "url": "https://example.com/winter.mp3"},
        headers=seller_auth,
    )
    assert r.status_code == 403


async def test_patch_site_theme_music_rejects_all_as_season(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    r = await client.patch(
        "/api/v1/site-theme/music", json={"season": "all", "url": "x"}, headers=owner_auth
    )
    assert r.status_code == 422


async def test_site_theme_music_url_reflects_active_season(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    """Свежая БД — треков нет (см. миграцию bbbc4d8e21f7) — musicUrl пуст."""
    await client.patch("/api/v1/site-theme", json={"seasonOverride": "winter"}, headers=owner_auth)
    empty = await client.get("/api/v1/site-theme")
    assert empty.json()["musicUrl"] is None

    r = await client.patch(
        "/api/v1/site-theme/music",
        json={"season": "winter", "url": "https://example.com/winter.mp3"},
        headers=owner_auth,
    )
    assert r.status_code == 200
    assert r.json()["musicUrl"] == "https://example.com/winter.mp3"

    # Другой сезон не должен получить чужой трек.
    other = await client.patch(
        "/api/v1/site-theme", json={"seasonOverride": "summer"}, headers=owner_auth
    )
    assert other.json()["musicUrl"] is None


async def test_site_theme_music_null_removes_track(
    client: httpx.AsyncClient, owner_auth: dict
) -> None:
    await client.patch("/api/v1/site-theme", json={"seasonOverride": "winter"}, headers=owner_auth)
    await client.patch(
        "/api/v1/site-theme/music",
        json={"season": "winter", "url": "https://x/y.mp3"},
        headers=owner_auth,
    )
    r = await client.patch(
        "/api/v1/site-theme/music", json={"season": "winter", "url": None}, headers=owner_auth
    )
    assert r.json()["musicUrl"] is None


async def test_site_theme_music_holiday_takes_priority_over_season(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    """Праздник с собственным треком побеждает трек сезона — тот же приоритет, что и у декора."""
    await client.patch("/api/v1/site-theme", json={"seasonOverride": "winter"}, headers=owner_auth)
    await client.patch(
        "/api/v1/site-theme/music",
        json={"season": "winter", "url": "https://example.com/winter.mp3"},
        headers=owner_auth,
    )
    hid = default_holidays["new_year"]
    await client.patch(
        f"/api/v1/holidays/{hid}",
        json={
            "name": "Новый год",
            "startMonth": 12,
            "startDay": 31,
            "endMonth": 1,
            "endDay": 1,
            "isActive": True,
            "musicUrl": "https://example.com/holiday.mp3",
        },
        headers=owner_auth,
    )
    await client.patch(
        "/api/v1/site-theme/holiday", json={"holidayOverride": hid}, headers=owner_auth
    )

    r = await client.get("/api/v1/site-theme")
    assert r.json()["musicUrl"] == "https://example.com/holiday.mp3"


async def test_site_theme_music_falls_back_to_season_when_holiday_has_no_track(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    """У праздника нет своего трека — не молчим, откатываемся на трек активного сезона."""
    await client.patch("/api/v1/site-theme", json={"seasonOverride": "winter"}, headers=owner_auth)
    await client.patch(
        "/api/v1/site-theme/music",
        json={"season": "winter", "url": "https://example.com/winter.mp3"},
        headers=owner_auth,
    )
    hid = default_holidays["new_year"]
    listing = (await client.get("/api/v1/holidays", headers=owner_auth)).json()
    assert next(h for h in listing if h["id"] == hid)["musicUrl"] is None
    await client.patch(
        "/api/v1/site-theme/holiday", json={"holidayOverride": hid}, headers=owner_auth
    )

    r = await client.get("/api/v1/site-theme")
    assert r.json()["musicUrl"] == "https://example.com/winter.mp3"
