"""Схемы для входа покупателей через Google (2026-07)."""

import uuid

from app.domain.enums import Locale
from app.schemas.base import CamelModel


class CustomerDTO(CamelModel):
    """То, что видит фронт после входа — НИКОГДА не содержит google_sub
    (внутренний идентификатор, не секрет, но и не нужен клиенту)."""

    id: uuid.UUID
    full_name: str
    email: str
    phone: str | None = None
    preferred_locale: Locale
    avatar_url: str | None = None
    # 2026-08-11, Telegram-интеграция: только факт привязки (да/нет), НЕ сам
    # chat_id — фронту достаточно знать, показывать ли кнопку "Подключить"
    # или "Уже подключено", сам chat_id ему не нужен и не должен утекать.
    telegram_connected: bool = False


class TelegramLinkResponse(CamelModel):
    """Диплинк для подключения Telegram — см. app/api/v1/routers/customer_auth.py."""

    deep_link: str


class GoogleSignInRequest(CamelModel):
    """ID-токен от Google Identity Services (фронт), не access-токен OAuth — разные вещи."""

    id_token: str


class CustomerTokenPair(CamelModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class CustomerAuthResponse(CamelModel):
    customer: CustomerDTO
    tokens: CustomerTokenPair


class CustomerRefreshRequest(CamelModel):
    refresh_token: str


class CustomerLogoutRequest(CamelModel):
    refresh_token: str
    all_devices: bool = False
