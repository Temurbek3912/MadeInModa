"""
Webhook клиентского Telegram-бота — 2026-08-11, Telegram-интеграция (по
запросу владельца: два отдельных бота, клиентский умеет ПРИНИМАТЬ
сообщения, не только отправлять).

Единственный сценарий, который здесь обрабатывается: клиент запросил
диплинк в личном кабинете (`POST /auth/customer/telegram-link`), перешёл
по нему в Telegram, бот показал экран "Start", клиент нажал — Telegram
присылает сюда `message.text == "/start <токен>"`. Всё остальное (любой
другой текст, стикеры, фото и т.д.) — тихо игнорируется, отвечаем 200 OK
без действий: Telegram интерпретирует любой не-200 как "не доставлено" и
будет повторять доставку того же update снова и снова.

Схема `_TelegramUpdate` ниже — НЕ CamelModel и не в app/schemas/: это не
наш API-контракт, а точная копия чужого (Telegram Bot API JSON уже в
своём собственном snake_case, `chat_id`/`message_id`/`from` и т.д.) —
переиспользовать CamelModel (camelCase↔snake_case конвертация под НАШ
фронт) здесь было бы категориальной ошибкой.
"""

from __future__ import annotations

import hmac

from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel

from app.core.config import settings
from app.core.deps import CustomerAuthServiceDep
from app.core.logging_config import logger
from app.core.queue import safe_enqueue
from app.tasks.notifications import send_telegram_link_confirmation

router = APIRouter(prefix="/telegram/webhook", tags=["telegram-webhook"])


class _TelegramChat(BaseModel):
    id: int


class _TelegramMessage(BaseModel):
    text: str | None = None
    chat: _TelegramChat


class _TelegramUpdate(BaseModel):
    update_id: int
    message: _TelegramMessage | None = None


@router.post(
    "/customer", status_code=status.HTTP_200_OK, summary="Webhook клиентского бота (для Telegram)"
)
async def customer_telegram_webhook(
    update: _TelegramUpdate,
    service: CustomerAuthServiceDep,
    x_telegram_bot_api_secret_token: str | None = Header(default=None),
) -> dict[str, bool]:
    """
    Проверка `X-Telegram-Bot-Api-Secret-Token` — единственная защита этого
    публичного эндпоинта (без неё кто угодно мог бы слать сюда POST,
    притворяясь Telegram, и привязывать чужие аккаунты к произвольным
    chat_id). Секрет задаётся один раз при регистрации вебхука через
    `setWebhook?...&secret_token=...` (см. backend/.env.example) — не
    самим этим кодом, тут только сверка.

    23.08.2026, найдено при аудите: сравнение через `!=` — не
    constant-time, теоретически позволяет посимвольно угадывать секрет по
    времени ответа (тайминг-атака). Для вебхук-секрета риск невысокий
    (не пароль пользователя, атакующему всё равно нужно закидывать много
    запросов), но `hmac.compare_digest` — тот же самый стандартный
    рецепт OWASP для ЛЮБого сравнения секретов, лишний повод не
    использовать не стоил того, чтобы оставлять `!=`.
    """
    if not settings.CUSTOMER_TELEGRAM_WEBHOOK_SECRET or not hmac.compare_digest(
        x_telegram_bot_api_secret_token or "", settings.CUSTOMER_TELEGRAM_WEBHOOK_SECRET
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid webhook secret")

    if update.message is None or not update.message.text:
        return {"ok": True}

    text = update.message.text.strip()
    if not text.startswith("/start"):
        return {"ok": True}

    token = text.removeprefix("/start").strip()
    chat_id = str(update.message.chat.id)

    if not token:
        # /start без токена — кто-то запустил бота напрямую, не по диплинку.
        return {"ok": True}

    customer = await service.link_telegram_chat(token, chat_id)
    logger.info("telegram_customer_link_attempt", extra={"linked": customer is not None})
    # 23.08.2026, найдено при аудите: раньше здесь стоял голый
    # `task_queue.enqueue(...)` — единственное место в проекте без
    # `asyncio.to_thread` (блокирует event loop на Redis round-trip) И без
    # обработки ошибок (см. докстринг safe_enqueue) — если бы Redis был
    # недоступен, этот хендлер поднял бы исключение, Telegram получил бы
    # не-200 и переслал бы тот же update повторно (и так до бесконечности,
    # пока Redis не восстановится, см. докстринг модуля выше про поведение
    # Telegram на не-200).
    await safe_enqueue(send_telegram_link_confirmation, chat_id, customer is not None)
    return {"ok": True}
