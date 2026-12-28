"""
Проверка Google ID-токена при входе покупателя (2026-07).

Отдельный модуль (не внутри customer_auth_service.py) по той же причине,
что security.py отделён от auth_service.py — это infra-проверка личности,
а не бизнес-логика "что делать с уже проверенным покупателем".

Google Identity Services (фронт) отдаёт нам ID-токен — подписанный Google
JWT, уже содержащий email/имя/фото. Мы НЕ доверяем ему слепо: проверяем
подпись против публичных ключей Google (кэшируются библиотекой) И claim
`aud` (кому предназначен токен) против GOOGLE_OAUTH_CLIENT_ID — без этой
второй проверки чужой валидный Google-токен (выданный ЛЮБОМУ another-app)
прошёл бы проверку подписи и был бы принят как наш собственный.
"""

from __future__ import annotations

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.repositories.interfaces.customer_repository import GoogleProfile

_VALID_ISSUERS = ("accounts.google.com", "https://accounts.google.com")


class GoogleTokenError(Exception):
    """ID-токен не прошёл проверку — неверная подпись/аудитория/эмитент/истёк срок."""


def verify_google_id_token(id_token_str: str, *, client_id: str) -> GoogleProfile:
    """
    Синхронная (делает сетевой запрос за публичными ключами Google при
    первом вызове, дальше — кэш библиотеки) — вызывающий код (сервис)
    обязан обернуть в `asyncio.to_thread`, не блокировать event loop
    напрямую (тот же паттерн, что и у RQ enqueue в order_service.py).
    """
    if not client_id:
        raise GoogleTokenError("Вход через Google не настроен (GOOGLE_OAUTH_CLIENT_ID пуст)")

    try:
        # google-auth не поставляет полноценные type stubs (тот же случай,
        # что и boto3, см. pyproject.toml) — verify_oauth2_token сам по себе
        # типизирован достаточно, чтобы IDE/mypy видели сигнатуру, но не
        # настолько, чтобы пройти --strict без точечного игнора именно
        # здесь (не бланково для всего google.*).
        claims = google_id_token.verify_oauth2_token(  # type: ignore[no-untyped-call]
            id_token_str, google_requests.Request(), client_id
        )
    except ValueError as exc:
        raise GoogleTokenError(f"Невалидный Google ID-токен: {exc}") from exc

    # verify_oauth2_token уже проверяет issuer внутри себя — эта проверка
    # намеренно избыточна (defense in depth): если поведение библиотеки
    # когда-либо изменится, наш собственный код всё равно не пропустит
    # токен от постороннего эмитента.
    if claims.get("iss") not in _VALID_ISSUERS:
        raise GoogleTokenError("Неверный издатель токена")

    email = claims.get("email")
    sub = claims.get("sub")
    if not email or not sub:
        raise GoogleTokenError("В токене нет email или sub")

    if claims.get("email_verified") is False:
        raise GoogleTokenError("Email в Google-аккаунте не подтверждён")

    return GoogleProfile(
        sub=sub,
        email=email,
        full_name=claims.get("name") or email,
        avatar_url=claims.get("picture"),
    )
