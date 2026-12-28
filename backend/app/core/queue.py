"""
Фоновая очередь задач — RQ поверх Redis (волна 3, п.C.1 техаудита от
2026-07-06).

БЫЛО: асинхронной отправки уведомлений (email/SMS/Telegram по заказу)
не было как класса — если бы её добавили синхронно в `OrderService.create()`,
она блокировала бы HTTP-ответ на всё время внешнего вызова. Redis уже
используется в проекте (refresh-токены — `app/core/redis_client.py`, rate
limiting — `app/core/rate_limit.py`) — заготовка под очередь задач почти
бесплатна: ничего нового поднимать в инфраструктуре не нужно.

RQ, а не Celery: один брокер результатов/задач (тот же Redis, тот же
`REDIS_URL`), без отдельного message broker (RabbitMQ и т.п.) — меньше
движущихся частей ради той же задачи, и меньше нового для команды, которая
уже поддерживает один Redis, а не два разных.

RQ — синхронная библиотека (нет официального async-клиента) — `enqueue()`
оборачивается в `asyncio.to_thread(...)` в месте вызова, тот же паттерн,
что уже используется для `S3ImageStorage`/`LocalDiskImageStorage`.

23.08.2026: вызывающий код должен использовать `safe_enqueue()` ниже, а
не `task_queue.enqueue` напрямую — см. её докстринг про то, почему прямой
вызов был багом (уронил бы основную HTTP-операцию из-за недоступности
Redis, хотя сама операция уже успешно сохранена в БД).
"""

import asyncio
from collections.abc import Callable

import redis
from rq import Queue

from app.core.config import settings
from app.core.logging_config import logger

# `type: ignore` — `redis.from_url` не имеет полных type stubs в
# установленной версии redis-py (известное ограничение, то же самое, что
# уже задокументировано в app/core/redis_client.py для async-клиента).
redis_conn = redis.from_url(settings.REDIS_URL)  # type: ignore[no-untyped-call]
task_queue = Queue("default", connection=redis_conn)


async def safe_enqueue(func: Callable[..., object], *args: object) -> None:
    """
    23.08.2026, найдено при аудите перед сдачей: ВЕЗДЕ, где раньше стоял
    голый `await asyncio.to_thread(task_queue.enqueue, func, *args)`
    (`OrderService.create()`/`update_status()`, `ProductService.
    adjust_variant_stock()`), недоступность Redis в момент вызова
    (`.enqueue()` внутри делает Redis-round-trip) роняла исключение
    ПРЯМО В HTTP-ОТВЕТ основной операции — при том, что сама операция
    (создание заказа, изменение остатка, смена статуса) к этому моменту
    уже УСПЕШНО закоммичена в БД. Результат: клиент видит 500 на
    "оформить заказ", хотя заказ на самом деле создан — и скорее всего
    оформит второй, дублируя его. Уведомление — сайд-эффект, не должно
    иметь возможность провалить основную операцию.

    Единая точка вместо try/except на каждом call site — чтобы не
    забыть на следующем месте (что уже один раз случилось: см.
    `telegram_webhook.py`, где enqueue стоял вообще без
    `asyncio.to_thread`, блокируя event loop).
    """
    try:
        await asyncio.to_thread(task_queue.enqueue, func, *args)
    except Exception:
        logger.exception(
            "task_enqueue_failed",
            extra={"task": getattr(func, "__name__", str(func))},
        )
