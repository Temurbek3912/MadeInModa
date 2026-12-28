"""
Базовые исключения приложения.

Требование проекта: единый формат ответа об ошибке для ВСЕХ эндпоинтов:

    {
      "error": {
        "code": "not_found",
        "message": "Товар не найден",
        "details": null
      }
    }

Любая бизнес-ошибка (в сервисах, репозиториях) должна наследоваться от
AppError — тогда она автоматически конвертируется в этот формат глобальным
exception handler'ом (см. app/main.py). Сервисы и репозитории НИКОГДА не
формируют HTTP-ответы напрямую — это нарушило бы границу слоёв.
"""

from typing import Any


class AppError(Exception):
    """Базовая ошибка приложения. Несёт HTTP-статус и машинно-читаемый код."""

    status_code: int = 400
    code: str = "app_error"

    def __init__(
        self,
        message: str,
        *,
        code: str | None = None,
        status_code: int | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        self.message = message
        self.code = code or self.code
        self.status_code = status_code or self.status_code
        self.details = details
        super().__init__(message)


class NotFoundError(AppError):
    """Сущность не найдена (аналог `findById`/`findBySlug` → null на фронте)."""

    status_code = 404
    code = "not_found"


class ValidationAppError(AppError):
    """Доменная валидация не прошла (отличается от Pydantic-валидации запроса)."""

    status_code = 422
    code = "validation_error"


class UnauthorizedError(AppError):
    """Не авторизован: токен отсутствует, истёк или невалиден."""

    status_code = 401
    code = "unauthorized"


class ForbiddenError(AppError):
    """Авторизован, но не хватает permission/роли (RBAC, Фаза D)."""

    status_code = 403
    code = "forbidden"


class ConflictError(AppError):
    """Конфликт состояния — например, удаление категории с товарами (раздел 7 хендоффа)."""

    status_code = 409
    code = "conflict"


class InsufficientStockError(ConflictError):
    """
    Недостаточно остатка для оформления заказа (волна 1, п.1.2 техаудита
    от 2026-07-06). Отдельный machine-readable `code` (не просто `conflict`)
    — фронтенд может показать специфичное сообщение "нет в наличии" вместо
    generic текста конфликта.
    """

    code = "insufficient_stock"


class CouponInvalidError(ConflictError):
    """
    Купон не может быть применён: истёк срок действия, не активен, лимит
    использований исчерпан (волна 1, п.1.3 техаудита). Отдельный
    machine-readable `code` от `insufficient_stock`/`conflict`.
    """

    code = "coupon_invalid"
