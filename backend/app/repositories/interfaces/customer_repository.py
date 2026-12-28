"""
Зеркало `ICustomerRepository.ts` (создаётся вместе с этим файлом — раньше
не существовало, т.к. не было ни одного реального клиента этого репозитория).

Значительно проще `IEmployeeRepository`: у покупателя нет пароля, роли,
прав — Google уже подтвердил личность на этапе входа (см.
`app/services/customer_auth_service.py`), здесь только чтение/запись самой
сущности.
"""

import uuid
from typing import Protocol

from app.domain.entities.customer import Customer


class GoogleProfile:
    """То, что мы доверяем из уже верифицированного Google ID-токена
    (не Pydantic — внутренний DTO слоя сервиса)."""

    __slots__ = ("sub", "email", "full_name", "avatar_url")

    def __init__(self, *, sub: str, email: str, full_name: str, avatar_url: str | None) -> None:
        self.sub = sub
        self.email = email
        self.full_name = full_name
        self.avatar_url = avatar_url


class ICustomerRepository(Protocol):
    async def find_by_id(self, id: uuid.UUID) -> Customer | None: ...

    async def find_by_google_sub(self, google_sub: str) -> Customer | None: ...

    async def find_by_email(self, email: str) -> Customer | None: ...

    async def create_from_google(self, profile: GoogleProfile) -> Customer:
        """Первый вход этого Google-аккаунта — создаёт новую строку в customers."""
        ...

    async def link_google_account(self, customer_id: uuid.UUID, profile: GoogleProfile) -> Customer:
        """
        Покупатель с таким email уже существовал (например, гипотетически
        через будущую email/password-регистрацию), но ещё не входил через
        Google — привязывает google_sub к уже существующей записи вместо
        создания дубликата по тому же email (email — unique).
        """
        ...

    async def touch_last_login(self, id: uuid.UUID) -> None: ...

    async def set_telegram_link_token(self, customer_id: uuid.UUID, token: str) -> None:
        """
        2026-08-11: генерирует диплинк для привязки клиентского Telegram-бота
        (см. app/api/v1/routers/telegram_webhook.py). Перезаписывает
        предыдущий токен, если клиент запросил ссылку повторно, не
        накапливая старые — предыдущая ссылка молча перестаёт работать.
        """
        ...

    async def find_by_telegram_link_token(self, token: str) -> Customer | None:
        """Вызывается из вебхука на каждый /start — не найдено = токен уже использован."""
        ...

    async def link_telegram_chat(self, customer_id: uuid.UUID, chat_id: str) -> Customer:
        """Сохраняет chat_id, очищает token — привязка одноразовая."""
        ...
