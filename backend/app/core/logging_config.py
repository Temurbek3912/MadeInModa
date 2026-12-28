"""
Структурированное логирование + мониторинг ошибок (волна 2, п.2.1 техаудита
от 2026-07-06).

БЫЛО: глобальный обработчик исключений в `app/main.py` не оставлял вообще
никакого диагностируемого следа — `except Exception: return 500` без единой
строки в лог. Отладка любого сбоя в проде была бы возможна только "методом
угадывания".

СТАЛО:
- Все логи приложения — в JSON (один объект на строку), готовы к приёму
  любым агрегатором (ELK/Loki/CloudWatch/Datadog) без дополнительного
  парсинга текста. В `ENVIRONMENT=local` — читаемый текстовый формат для
  терминала разработчика (JSON неудобно читать глазами при разработке).
- Sentry (`sentry-sdk`) инициализируется, ТОЛЬКО если задан `SENTRY_DSN` —
  без него `sentry_sdk.init()` не вызывается вообще, а `capture_exception()`
  становится безопасным no-op (поведение самого SDK, а не наша обёртка).
  Реальный DSN конкретного проекта Anthropic не проверяла и не может —
  интеграция должна быть настоящей, не сымитированной; здесь — правильно
  собранная точка подключения, которая заработает при первом реальном DSN
  в `.env`, без единой строчки правок кода.
"""

import json
import logging
import sys
from datetime import UTC, datetime
from typing import Any

from app.core.config import settings

logger = logging.getLogger("app")


class _JsonFormatter(logging.Formatter):
    """Один JSON-объект на строку лога — минимум, ожидаемый log-агрегаторами."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        # `extra={...}`, переданный в logger.info(..., extra={...}) — попадает
        # сюда автоматически как атрибуты record, кроме стандартных полей.
        standard_fields = logging.LogRecord("", 0, "", 0, "", (), None).__dict__.keys()
        for key, value in record.__dict__.items():
            if key not in standard_fields and key not in payload:
                payload[key] = value
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str, ensure_ascii=False)


def configure_logging() -> None:
    """Идемпотентна — безопасно вызывать повторно (например, в тестах)."""
    root = logging.getLogger()
    root.handlers.clear()

    handler = logging.StreamHandler(sys.stdout)
    if settings.ENVIRONMENT == "local":
        # Человекочитаемый формат для разработки — JSON неудобно читать глазами.
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s"))
    else:
        handler.setFormatter(_JsonFormatter())

    root.addHandler(handler)
    root.setLevel(settings.LOG_LEVEL)

    # uvicorn настраивает свои логгеры отдельно — переиспользуем наш формат.
    for noisy_logger in ("uvicorn", "uvicorn.access", "uvicorn.error"):
        logging.getLogger(noisy_logger).handlers = []
        logging.getLogger(noisy_logger).propagate = True


def init_sentry() -> None:
    """No-op, если `SENTRY_DSN` не задан — безопасно вызывать всегда."""
    if not settings.SENTRY_DSN:
        return

    import sentry_sdk

    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        environment=settings.ENVIRONMENT,
        traces_sample_rate=0.1,
    )
