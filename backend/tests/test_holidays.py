"""
Тесты праздников — 2026-08-11, фаза "сезоны/праздники" (Phase C).

Юнит-тесты is_holiday_active/resolve_active_holiday вызывают функции
напрямую с явным `today` — без обращения к БД/системным часам, поэтому
границы (7 дней, переход через год) проверяются точно и не зависят от
того, в какой реальный день запущены тесты. API-тесты, наоборот, создают
праздники со смещением ОТНОСИТЕЛЬНО date.today() — тоже независимо от
календарной даты запуска.
"""

from __future__ import annotations

import importlib.util
import pathlib
import uuid
from datetime import date, timedelta

import httpx
import pytest
from sqlalchemy import text

from app.db.base import engine
from app.db.default_holidays import DEFAULT_HOLIDAYS
from app.domain.entities.holiday import Holiday
from app.services.holiday_service import (
    DEFAULT_LEAD_DAYS,
    is_holiday_active,
    resolve_active_holiday,
)


def _holiday(
    start_month: int, start_day: int, end_month: int, end_day: int, *, is_active: bool = True
) -> Holiday:
    import datetime as dt

    now = dt.datetime.now(dt.UTC)
    return Holiday(
        id=uuid.uuid4(),
        created_at=now,
        updated_at=now,
        key="test_holiday",
        name="Тестовый праздник",
        start_month=start_month,
        start_day=start_day,
        end_month=end_month,
        end_day=end_day,
        is_active=is_active,
    )


# --- is_holiday_active: однодневный праздник без перехода через год ---


def test_is_active_on_exact_day() -> None:
    h = _holiday(3, 21, 3, 21)  # Навруз
    assert is_holiday_active(h, date(2026, 3, 21)) is True


def test_is_active_within_lead_days_before() -> None:
    h = _holiday(3, 21, 3, 21)
    assert is_holiday_active(h, date(2026, 3, 21) - timedelta(days=DEFAULT_LEAD_DAYS)) is True


def test_is_not_active_before_lead_window() -> None:
    h = _holiday(3, 21, 3, 21)
    assert is_holiday_active(h, date(2026, 3, 21) - timedelta(days=DEFAULT_LEAD_DAYS + 1)) is False


def test_is_not_active_after_end_date() -> None:
    h = _holiday(3, 21, 3, 21)
    assert is_holiday_active(h, date(2026, 3, 22)) is False


# --- is_holiday_active: переход через границу года (Новый год: 31.12 → 01.01) ---


def test_new_year_active_within_lead_days_in_december() -> None:
    h = _holiday(12, 31, 1, 1)
    assert (
        is_holiday_active(h, date(2026, 12, 26)) is True
    )  # 31.12 - 5 дней, внутри 7-дневного запаса


def test_new_year_not_active_too_early_in_december() -> None:
    h = _holiday(12, 31, 1, 1)
    assert is_holiday_active(h, date(2026, 12, 20)) is False  # 31.12 - 11 дней, за пределами запаса


def test_new_year_active_on_end_day_in_january() -> None:
    h = _holiday(12, 31, 1, 1)
    assert is_holiday_active(h, date(2027, 1, 1)) is True


def test_new_year_not_active_after_january_first() -> None:
    h = _holiday(12, 31, 1, 1)
    assert is_holiday_active(h, date(2027, 1, 2)) is False


# --- resolve_active_holiday ---


def test_resolve_returns_none_when_nothing_matches() -> None:
    holidays = [_holiday(3, 21, 3, 21)]
    assert resolve_active_holiday(holidays, None, date(2026, 6, 1)) is None


def test_resolve_auto_picks_matching_holiday() -> None:
    h = _holiday(3, 21, 3, 21)
    assert resolve_active_holiday([h], None, date(2026, 3, 21)) is h


def test_resolve_manual_override_ignores_date() -> None:
    h = _holiday(3, 21, 3, 21)
    # Форсирован вручную — активен, даже если сегодня совсем не его время.
    assert resolve_active_holiday([h], h.id, date(2026, 8, 1)) is h


def test_resolve_disabled_holiday_never_active_even_via_override() -> None:
    """Ключевое правило: is_active=False — праздник не показывается НИ В КАКОМ режиме."""
    h = _holiday(3, 21, 3, 21, is_active=False)
    assert resolve_active_holiday([h], h.id, date(2026, 3, 21)) is None
    assert resolve_active_holiday([h], None, date(2026, 3, 21)) is None


# --- API: только просмотр и редактирование (25.10.2026) ---


def _update_body(**over: object) -> dict[str, object]:
    body: dict[str, object] = {
        "name": "Тест",
        "startMonth": 6,
        "startDay": 1,
        "endMonth": 6,
        "endDay": 3,
        "isActive": True,
    }
    body.update(over)
    return body


async def test_list_holidays_requires_settings_manage(
    client: httpx.AsyncClient, seller_auth: dict
) -> None:
    r = await client.get("/api/v1/holidays", headers=seller_auth)
    assert r.status_code == 403


async def test_list_holidays_returns_the_fixed_set(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    r = await client.get("/api/v1/holidays", headers=owner_auth)
    assert r.status_code == 200
    assert {h["key"] for h in r.json()} == {row[0] for row in DEFAULT_HOLIDAYS}
    assert len(r.json()) == 9


async def test_holidays_cannot_be_created_via_api(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    """Владелец: «не хочу, чтобы можно было добавить новый праздник» — метода нет вовсе (405)."""
    r = await client.post(
        "/api/v1/holidays",
        json={
            "key": "my_own",
            "name": "Свой",
            "startMonth": 1,
            "startDay": 1,
            "endMonth": 1,
            "endDay": 1,
        },
        headers=owner_auth,
    )
    assert r.status_code == 405
    listing = await client.get("/api/v1/holidays", headers=owner_auth)
    assert len(listing.json()) == 9


async def test_holidays_cannot_be_deleted_via_api(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    """Владелец: «не хочу, чтобы можно было удалить» — DELETE нет вовсе (405), даже у него."""
    r = await client.delete(f"/api/v1/holidays/{default_holidays['new_year']}", headers=owner_auth)
    assert r.status_code == 405
    listing = await client.get("/api/v1/holidays", headers=owner_auth)
    assert any(h["key"] == "new_year" for h in listing.json())


async def test_update_holiday_changes_name_dates_flag_and_music(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    hid = default_holidays["navruz"]
    r = await client.patch(
        f"/api/v1/holidays/{hid}",
        json=_update_body(
            name="Навруз (праздник весны)",
            startMonth=3,
            startDay=20,
            endMonth=3,
            endDay=22,
            isActive=False,
            musicUrl="https://example.com/navruz.mp3",
        ),
        headers=owner_auth,
    )
    assert r.status_code == 200
    body = r.json()
    assert body["key"] == "navruz"
    assert body["name"] == "Навруз (праздник весны)"
    assert (body["startDay"], body["endDay"]) == (20, 22)
    assert body["isActive"] is False
    assert body["musicUrl"] == "https://example.com/navruz.mp3"


async def test_update_holiday_cannot_change_key(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    """`key` — стабильный идентификатор, за ним закреплено оформление; в теле игнорируется."""
    hid = default_holidays["womens_day"]
    r = await client.patch(
        f"/api/v1/holidays/{hid}", json=_update_body(key="hacked"), headers=owner_auth
    )
    assert r.status_code == 200
    assert r.json()["key"] == "womens_day"


async def test_update_holiday_requires_auth(
    client: httpx.AsyncClient, default_holidays: dict[str, str]
) -> None:
    r = await client.patch(f"/api/v1/holidays/{default_holidays['navruz']}", json=_update_body())
    assert r.status_code == 403


async def test_update_holiday_rejects_invalid_calendar_day(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    """30 февраля не существует — 422, а не тихое принятие мусорной даты."""
    r = await client.patch(
        f"/api/v1/holidays/{default_holidays['navruz']}",
        json=_update_body(startMonth=2, startDay=30, endMonth=2, endDay=30),
        headers=owner_auth,
    )
    assert r.status_code == 422


async def test_update_holiday_rejects_empty_name(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    r = await client.patch(
        f"/api/v1/holidays/{default_holidays['navruz']}",
        json=_update_body(name=""),
        headers=owner_auth,
    )
    assert r.status_code == 422


async def test_update_unknown_holiday_is_404(client: httpx.AsyncClient, owner_auth: dict) -> None:
    r = await client.patch(
        f"/api/v1/holidays/{uuid.uuid4()}", json=_update_body(), headers=owner_auth
    )
    assert r.status_code == 404


# --- Интеграция с /site-theme ---


async def test_site_theme_reflects_active_holiday_by_date(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    """
    Передвигаем даты стандартного праздника так, чтобы окно гарантированно
    содержало "сегодня" (не зависим от реальной даты запуска тестов), и
    проверяем, что публичный GET /site-theme видит его без ручного override.
    """
    today = date.today()
    r = await client.patch(
        f"/api/v1/holidays/{default_holidays['teachers_day']}",
        json=_update_body(
            name="Сегодняшний праздник",
            startMonth=today.month,
            startDay=today.day,
            endMonth=today.month,
            endDay=today.day,
        ),
        headers=owner_auth,
    )
    assert r.status_code == 200

    theme = await client.get("/api/v1/site-theme")
    assert theme.status_code == 200
    body = theme.json()
    assert body["holidayMode"] == "auto"
    assert body["activeHoliday"] is not None
    assert body["activeHoliday"]["key"] == "teachers_day"


async def test_site_theme_holiday_manual_override(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    far_away = date.today() + timedelta(days=100)
    hid = default_holidays["constitution_day"]
    await client.patch(
        f"/api/v1/holidays/{hid}",
        json=_update_body(
            startMonth=far_away.month,
            startDay=far_away.day,
            endMonth=far_away.month,
            endDay=far_away.day,
        ),
        headers=owner_auth,
    )

    r = await client.patch(
        "/api/v1/site-theme/holiday", json={"holidayOverride": hid}, headers=owner_auth
    )
    assert r.status_code == 200
    body = r.json()
    assert body["holidayMode"] == "manual"
    assert body["activeHoliday"]["id"] == hid

    # Сброс обратно на авто.
    r2 = await client.patch(
        "/api/v1/site-theme/holiday", json={"holidayOverride": None}, headers=owner_auth
    )
    assert r2.status_code == 200
    assert r2.json()["holidayMode"] == "auto"
    assert r2.json()["activeHoliday"] is None  # праздник далеко, авто-режим его не подхватывает


async def test_disabling_forced_holiday_removes_it_from_site_theme(
    client: httpx.AsyncClient, owner_auth: dict, default_holidays: dict[str, str]
) -> None:
    """
    Раньше здесь проверялось удаление форсированного праздника. Удалять больше
    нельзя, зато можно выключить: выключенный праздник не показывается НИ В
    КАКОМ режиме, даже если ручной выбор на него всё ещё указывает.
    """
    hid = default_holidays["new_year"]
    await client.patch(
        "/api/v1/site-theme/holiday", json={"holidayOverride": hid}, headers=owner_auth
    )
    assert (await client.get("/api/v1/site-theme")).json()["activeHoliday"]["id"] == hid

    await client.patch(
        f"/api/v1/holidays/{hid}",
        json=_update_body(
            name="Новый год", startMonth=12, startDay=31, endMonth=1, endDay=1, isActive=False
        ),
        headers=owner_auth,
    )

    body = (await client.get("/api/v1/site-theme")).json()
    assert body["activeHoliday"] is None


# --- Миграция a1b2c3d4e5f6: вернуть недостающие стандартные праздники ---


def _load_migration() -> object:
    path = (
        pathlib.Path(__file__).resolve().parent.parent
        / "alembic"
        / "versions"
        / "a1b2c3d4e5f6_ensure_default_holidays.py"
    )
    spec = importlib.util.spec_from_file_location("ensure_default_holidays_migration", path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


async def test_migration_restores_missing_defaults_without_overwriting_edits() -> None:
    migration = _load_migration()
    async with engine.begin() as conn:
        # Таблица пуста (её очистил _clean_state): все 9 должны вернуться.
        inserted = await conn.run_sync(migration.ensure_default_holidays)  # type: ignore[attr-defined]
        assert inserted == 9

        # Владелец поменял даты и название — повторный прогон ничего не трогает.
        await conn.execute(
            text(
                "UPDATE holidays SET name = 'Мой Новый год', start_day = 25 WHERE key = 'new_year'"
            )
        )
        # ...и когда-то удалил Навруз — он должен вернуться, остальные остаться.
        await conn.execute(text("DELETE FROM holidays WHERE key = 'navruz'"))
        inserted_again = await conn.run_sync(migration.ensure_default_holidays)  # type: ignore[attr-defined]
        assert inserted_again == 1

        rows = (
            await conn.execute(text("SELECT key, name, start_day FROM holidays ORDER BY key"))
        ).all()
    by_key = {r[0]: r for r in rows}
    assert len(rows) == 9
    assert by_key["new_year"][1] == "Мой Новый год" and by_key["new_year"][2] == 25
    assert by_key["navruz"][1] == "Навруз"


@pytest.mark.parametrize(
    ("key", "old_name", "new_name"),
    [
        (
            "roza_hayit",
            "Ро\u02bbза хайит (Ийд аль-Фитр) \u2014 дата на 2026 год, "
            "лунный календарь, обновлять ежегодно",
            "Ро\u02bbза хайит (Ийд аль-Фитр)",
        ),
        (
            "qurbon_hayit",
            "Курбан хайит (Ийд аль-Адха) \u2014 дата на 2026 год, "
            "лунный календарь, обновлять ежегодно",
            "Курбан хайит (Ийд аль-Адха)",
        ),
    ],
)
async def test_migration_cleans_only_the_original_long_names(
    key: str, old_name: str, new_name: str
) -> None:
    migration = _load_migration()
    async with engine.begin() as conn:
        await conn.run_sync(migration.ensure_default_holidays)  # type: ignore[attr-defined]

        # Исходное длинное название из первой миграции -> заменяется чистым.
        await conn.execute(
            text("UPDATE holidays SET name = :n WHERE key = :k"), {"n": old_name, "k": key}
        )
        await conn.run_sync(migration.ensure_default_holidays)  # type: ignore[attr-defined]
        got = (
            await conn.execute(text("SELECT name FROM holidays WHERE key = :k"), {"k": key})
        ).scalar_one()
        assert got == new_name

        # Название, которое владелец поставил сам, не трогаем.
        await conn.execute(text("UPDATE holidays SET name = 'Мой Ид' WHERE key = :k"), {"k": key})
        await conn.run_sync(migration.ensure_default_holidays)  # type: ignore[attr-defined]
        got = (
            await conn.execute(text("SELECT name FROM holidays WHERE key = :k"), {"k": key})
        ).scalar_one()
        assert got == "Мой Ид"
