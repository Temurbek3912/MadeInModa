"""
Задачи уведомлений о заказе — выполняются в отдельном RQ worker-процессе
(волна 3, п.C.1 техаудита от 2026-07-06), вне HTTP-запроса создания заказа.

2026-07, фаза 2 бэклога, п.7: Telegram Bot API — бесплатно, без лимитов на
такой объём заказов. Если STAFF_TELEGRAM_BOT_TOKEN/STAFF_TELEGRAM_CHAT_ID не
заданы — задача только логирует (тот же принцип, что и у Sentry без
`SENTRY_DSN`, см. `app/core/logging_config.py`) — ничего не ломается, если
владелец ещё не создал бота. Сама очередь, факт асинхронного выполнения вне
запроса и вызов из `OrderService.create()` — не изменились, только тело задачи.

2026-08-11: переименовано из TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID в
STAFF_TELEGRAM_* — появился ВТОРОЙ, отдельный бот для клиентов (см.
`send_order_dispatched` ниже и `app/api/v1/routers/telegram_webhook.py`),
понадобилось различать, к какому боту относится каждая настройка.

Ошибка отправки в Telegram (сеть, неверный токен) НЕ должна ронять задачу —
заказ уже успешно создан к этому моменту, отсутствие уведомления не должно
превращаться в проблему, которую видит покупатель или которую RQ будет
настойчиво повторять.
"""

import httpx

from app.core.config import settings
from app.core.logging_config import logger

_TELEGRAM_API_URL = "https://api.telegram.org/bot{token}/sendMessage"
_TELEGRAM_TIMEOUT_SECONDS = 10


def send_order_confirmation(
    order_id: str,
    order_number: str,
    customer_phone: str,
    customer_name: str,
    total: int,
    items_summary: str,
) -> None:
    logger.info(
        "order_confirmation_notification_dispatched",
        extra={
            "order_id": order_id,
            "order_number": order_number,
            "customer_phone_masked": _mask_phone(customer_phone),
        },
    )

    if not settings.STAFF_TELEGRAM_BOT_TOKEN or not settings.STAFF_TELEGRAM_CHAT_ID:
        return

    message = (
        f"🛍 <b>Новый заказ {order_number}</b>\n"
        f"Клиент: {customer_name}\n"
        f"Телефон: {customer_phone}\n"
        f"Сумма: {total:,} сум".replace(",", " ") + "\n\n"
        f"Товары:\n{items_summary}"
    )

    try:
        response = httpx.post(
            _TELEGRAM_API_URL.format(token=settings.STAFF_TELEGRAM_BOT_TOKEN),
            json={
                "chat_id": settings.STAFF_TELEGRAM_CHAT_ID,
                "text": message,
                "parse_mode": "HTML",
            },
            timeout=_TELEGRAM_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        logger.warning(
            "telegram_order_notification_failed",
            extra={"order_id": order_id, "order_number": order_number, "error": str(exc)},
        )


def send_low_stock_alert(
    product_id: str,
    product_name: str,
    variant_label: str,
    stock: int,
) -> None:
    """
    22.08.2026, по прямому делегированию владельца («думай сам», см. п.3
    changelog'а от 21.08): товар заканчивается на складе.

    Вызывается из `ProductService.adjust_variant_stock` ТОЛЬКО в момент
    ПЕРЕХОДА варианта в худшую доступность (`in_stock` → `low_stock`/
    `out_of_stock`, или `low_stock` → `out_of_stock`) — не при каждом
    изменении остатка, пока он остаётся в той же категории, иначе
    сотрудники получали бы повторное сообщение на каждую продажу штучного
    товара с остатком 1-2 шт. Сам порог "мало" не дублируется здесь —
    решение уже принято в `compute_availability` (общий источник истины
    и для бейджа на витрине, и для этого уведомления).

    Тот же принцип no-op при пустом токене и try/except вокруг сети, что
    и у `send_order_confirmation` выше — остаток уже сохранён в БД к
    этому моменту, отсутствие уведомления не должно превращаться в
    проблему.
    """
    logger.info(
        "low_stock_alert_dispatched",
        extra={"product_id": product_id, "variant_label": variant_label, "stock": stock},
    )

    if not settings.STAFF_TELEGRAM_BOT_TOKEN or not settings.STAFF_TELEGRAM_CHAT_ID:
        return

    emoji = "🔴" if stock == 0 else "🟡"
    status_text = "закончился" if stock == 0 else f"осталось {stock} шт."
    message = (
        f"{emoji} <b>{product_name}</b> ({variant_label}) — {status_text}\n"
        f"Пополните остаток или снимите с продажи."
    )

    try:
        response = httpx.post(
            _TELEGRAM_API_URL.format(token=settings.STAFF_TELEGRAM_BOT_TOKEN),
            json={
                "chat_id": settings.STAFF_TELEGRAM_CHAT_ID,
                "text": message,
                "parse_mode": "HTML",
            },
            timeout=_TELEGRAM_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        logger.warning(
            "telegram_low_stock_alert_failed",
            extra={"product_id": product_id, "error": str(exc)},
        )


def send_delivered_unpaid_alert(
    order_id: str,
    order_number: str,
    customer_name: str,
    total: int,
) -> None:
    """
    22.08.2026, по прямому делегированию владельца («думай сам», см. п.3
    changelog'а от 21.08): заказ отмечен доставленным, но ещё не оплачен
    (наложенный платёж — единственный способ оплаты, см. докстринг
    `PaymentStatus`; курьер мог не довезти наличные до кассы/не сообщить
    об оплате).

    Вызывается из `OrderService.update_status` ровно один раз — в момент
    самого перехода статуса заказа в `delivered`, а не повторным опросом,
    поэтому дублирующих сообщений по одному и тому же заказу быть не
    должно (если статус уже был `delivered`, повторный переход в него же
    запрещён графом переходов статуса раньше, чем дойдёт досюда).
    """
    logger.info(
        "delivered_unpaid_alert_dispatched",
        extra={"order_id": order_id, "order_number": order_number},
    )

    if not settings.STAFF_TELEGRAM_BOT_TOKEN or not settings.STAFF_TELEGRAM_CHAT_ID:
        return

    message = (
        f"⚠️ <b>Заказ {order_number} доставлен, но не оплачен</b>\n"
        f"Клиент: {customer_name}\n"
        f"Сумма: {total:,} сум".replace(",", " ") + "\n\n"
        "Проверьте наложенный платёж и отметьте оплату вручную, когда деньги поступят."
    )

    try:
        response = httpx.post(
            _TELEGRAM_API_URL.format(token=settings.STAFF_TELEGRAM_BOT_TOKEN),
            json={
                "chat_id": settings.STAFF_TELEGRAM_CHAT_ID,
                "text": message,
                "parse_mode": "HTML",
            },
            timeout=_TELEGRAM_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        logger.warning(
            "telegram_delivered_unpaid_alert_failed",
            extra={"order_id": order_id, "order_number": order_number, "error": str(exc)},
        )


def _mask_phone(phone: str) -> str:
    """PII: даже в собственных логах телефон целиком не нужен — только для сверки последних цифр."""
    if len(phone) <= 4:
        return "*" * len(phone)
    return "*" * (len(phone) - 4) + phone[-4:]


def send_telegram_link_confirmation(chat_id: str, success: bool) -> None:
    """
    2026-08-11: ответ клиенту сразу после /start — вызывается из
    вебхука (app/api/v1/routers/telegram_webhook.py) уже ПОСЛЕ того, как
    сама привязка (запись chat_id в БД) синхронно завершилась в самом
    вебхуке (она должна была случиться до ответа Telegram'у в любом
    случае). Через очередь, а не прямым httpx-вызовом внутри вебхука — тот
    же принцип, что и у остальных исходящих сообщений в этом модуле:
    вебхук должен ответить Telegram'у быстро (иначе Telegram начнёт
    повторно слать тот же update), не дожидаясь сетевого вызова обратно к
    Telegram же.
    """
    if not settings.CUSTOMER_TELEGRAM_BOT_TOKEN:
        return

    message = (
        "✅ Готово! Теперь вы будете получать уведомления о заказах здесь."
        if success
        else "⚠️ Ссылка недействительна или уже была использована. "
        "Запросите новую в личном кабинете на сайте."
    )

    try:
        response = httpx.post(
            _TELEGRAM_API_URL.format(token=settings.CUSTOMER_TELEGRAM_BOT_TOKEN),
            json={"chat_id": chat_id, "text": message},
            timeout=_TELEGRAM_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        logger.warning("telegram_link_confirmation_failed", extra={"error": str(exc)})


def send_order_dispatched(order_id: str, order_number: str, customer_chat_id: str) -> None:
    """
    2026-08-11, по запросу владельца: "только уведомление о том, что товар
    отправлен через службу доставки и прибудет в ближайшее время" — ровно
    ОДНО уведомление клиенту (не два отдельных "в пути"/"доставлено" — эта
    информация о фактической доставке системе всё равно неоткуда взять,
    магазин работает с внешними службами вроде BTS без API-интеграции, см.
    докстринг OrderService.mark_as_dispatched).

    `customer_chat_id` — вызывающий код (OrderService) уже резолвит его из
    Customer.telegram_chat_id ДО постановки в очередь; если у заказа нет
    привязанного покупателя или покупатель не подключил Telegram — задача
    в очередь вообще не ставится (см. вызывающий код), эта функция всегда
    получает валидный chat_id, если её вызвали.
    """
    logger.info(
        "order_dispatched_notification_enqueued",
        extra={"order_id": order_id, "order_number": order_number},
    )

    if not settings.CUSTOMER_TELEGRAM_BOT_TOKEN:
        return

    message = (
        f"📦 Ваш заказ {order_number} передан в службу доставки и "
        f"прибудет по указанному адресу в ближайшее время."
    )

    try:
        response = httpx.post(
            _TELEGRAM_API_URL.format(token=settings.CUSTOMER_TELEGRAM_BOT_TOKEN),
            json={"chat_id": customer_chat_id, "text": message},
            timeout=_TELEGRAM_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        logger.warning(
            "telegram_dispatch_notification_failed",
            extra={"order_id": order_id, "order_number": order_number, "error": str(exc)},
        )
