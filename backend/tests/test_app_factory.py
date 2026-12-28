"""
Фабрика приложения (`create_app()`) — волна 3, пп.A.2/A.3 техаудита от
2026-07-06.

Строит ОТДЕЛЬНЫЙ экземпляр приложения через `create_app()` с
монkeypatch-нутыми настройками — не переиспользует общий `client`/`app` из
conftest.py (тот собирается один раз при импорте `app.main` с
`ENVIRONMENT=local` для всего тестового набора). Проверяет атрибуты
FastAPI-приложения напрямую, без реального HTTP-запроса — обе проверки
касаются того, что "запечено" в приложение при сборке, не рантайм-поведения
конкретного запроса.
"""

from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.core.config import settings
from app.main import create_app


def test_docs_disabled_in_production(monkeypatch) -> None:
    """Волна 3, п.A.3: открытая карта API в production снижает стоимость разведки для атакующего."""
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    app = create_app()
    assert app.docs_url is None
    assert app.redoc_url is None
    assert app.openapi_url is None


def test_docs_enabled_outside_production(monkeypatch) -> None:
    monkeypatch.setattr(settings, "ENVIRONMENT", "local")
    app = create_app()
    assert app.docs_url == "/docs"
    assert app.redoc_url == "/redoc"
    assert app.openapi_url == "/openapi.json"


def test_proxy_headers_middleware_not_added_by_default(monkeypatch) -> None:
    """
    Волна 3, п.A.2: secure by default — без явно заданных TRUSTED_PROXY_IPS
    заголовку X-Forwarded-For доверять нельзя (иначе rate limiting можно
    обойти его подделкой).
    """
    monkeypatch.setattr(settings, "TRUSTED_PROXY_IPS", "")
    app = create_app()
    middleware_classes = [m.cls for m in app.user_middleware]
    assert ProxyHeadersMiddleware not in middleware_classes


def test_proxy_headers_middleware_added_when_trusted_ips_configured(monkeypatch) -> None:
    monkeypatch.setattr(settings, "TRUSTED_PROXY_IPS", "10.0.0.5,10.0.0.6")
    app = create_app()
    middleware_classes = [m.cls for m in app.user_middleware]
    assert ProxyHeadersMiddleware in middleware_classes


def test_database_url_for_reads_falls_back_to_primary_when_replica_not_configured(
    monkeypatch,
) -> None:
    """
    Волна 3, п.C.2: готовность к read-реплике на уровне кода — без реального
    DATABASE_URL_REPLICA каталог/поиск продолжают идти в ту же БД, что и
    раньше (никакой новой инфраструктуры не требуется, пока реплики нет).
    """
    monkeypatch.setattr(settings, "DATABASE_URL_REPLICA", "")
    assert settings.database_url_for_reads == settings.DATABASE_URL


def test_database_url_for_reads_prefers_replica_when_configured(monkeypatch) -> None:
    monkeypatch.setattr(
        settings, "DATABASE_URL_REPLICA", "postgresql+asyncpg://moda:moda@replica-host:5432/moda"
    )
    assert (
        settings.database_url_for_reads == "postgresql+asyncpg://moda:moda@replica-host:5432/moda"
    )
