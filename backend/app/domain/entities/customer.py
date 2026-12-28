"""Зеркало `Customer.ts`."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from app.domain.entities.shared import BaseEntity
from app.domain.enums import Locale


@dataclass(kw_only=True)
class Customer(BaseEntity):
    """
    passwordHash НИКОГДА не входит в эту сущность — покупатель входит через
    Google (Identity Services), пароля у нас для него просто нет. Если
    появится email/password-регистрация (вне текущего объёма), пароль будет
    жить отдельно, ровно как и у Employee (см. employee.py), и наружу (в
    API-схему) не отдаётся в принципе.
    """

    full_name: str
    email: str
    phone: str | None = None
    preferred_locale: Locale
    google_sub: str | None = None
    avatar_url: str | None = None
    last_login_at: datetime | None = None
    # 2026-08-11, привязка клиентского Telegram-бота: `telegram_chat_id` —
    # заполняется, когда клиент подтвердил привязку через /start (см.
    # app/api/v1/routers/telegram_webhook.py). `telegram_link_token` —
    # временный, живёт только между "клиент запросил ссылку" и "перешёл в
    # бота и нажал /start"; очищается сразу после успешной привязки —
    # хранить его дальше незачем и небезопасно (это фактически предъявительский
    # код, дающий привязать чужой Telegram к аккаунту, если бы утёк).
    telegram_chat_id: str | None = None
    telegram_link_token: str | None = None
