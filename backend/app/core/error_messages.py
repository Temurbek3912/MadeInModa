"""
Локализация сообщений об ошибках (волна 2, п.2.5 техаудита от 2026-07-06).

БЫЛО: тексты ошибок в `app/core/exceptions.py`/`app/services/*`/
`app/repositories/*` были захардкожены на русском независимо от локали
запроса — при том, что контент товаров/категорий уже мультиязычен
(`ru`/`uz`/`en`, см. `Locale` в `app/domain/enums.py`). Для мультиязычного
сайта это не блокирует индексацию, но означает, что англо- или
узбекоязычный покупатель при ошибке (например, товар недоступен) видел
текст на русском.

СТАЛО: сообщения для НАИБОЛЕЕ покупательских, реально видимых сценариев
(нехватка остатка, невалидный купон, заказ/товар не найден при гостевом
чекауте/отслеживании) переведены на все 3 локали здесь, резолвятся по
локали конкретного запроса перед тем, как попасть в исключение.

Сознательно НЕ покрывает административные ошибки (RBAC, конфликты статусов
заказа, дубликаты SKU и т.п.) — панель администратора не мультиязычна
(штат говорит по-русски), в отличие от покупательской витрины; это разные
аудитории с разными требованиями к локализации. Расширять этот каталог по
мере появления новых покупательских сценариев, а не переводить весь API
одним махом.
"""

from app.domain.enums import Locale

_MESSAGES: dict[str, dict[Locale, str]] = {
    "insufficient_stock": {
        Locale.RU: "Недостаточно товара на складе (запрошено: {quantity})",
        Locale.UZ: "Omborda yetarli mahsulot yo'q (so'ralgan: {quantity})",
        Locale.EN: "Not enough stock available (requested: {quantity})",
    },
    "coupon_invalid": {
        Locale.RU: "Купон '{code}' недействителен или условия не выполнены",
        Locale.UZ: "'{code}' kuponi yaroqsiz yoki shartlar bajarilmagan",
        Locale.EN: "Coupon '{code}' is invalid or its conditions are not met",
    },
    "coupon_per_customer_limit": {
        Locale.RU: "Купон '{code}' уже использован максимальное число раз этим покупателем",
        Locale.UZ: "'{code}' kuponi ushbu xaridor tomonidan maksimal marta ishlatilgan",
        Locale.EN: (
            "Coupon '{code}' has already been used the maximum number of times " "by this customer"
        ),
    },
    "coupon_exhausted": {
        Locale.RU: "Купон '{code}' только что исчерпал лимит использований",
        Locale.UZ: "'{code}' kuponi hozirgina foydalanish limitiga yetdi",
        Locale.EN: "Coupon '{code}' has just reached its usage limit",
    },
    "variant_not_found": {
        Locale.RU: "Вариант товара не найден",
        Locale.UZ: "Mahsulot varianti topilmadi",
        Locale.EN: "Product variant not found",
    },
    "variant_product_mismatch": {
        Locale.RU: "Вариант товара не принадлежит указанному товару",
        Locale.UZ: "Mahsulot varianti ko'rsatilgan mahsulotga tegishli emas",
        Locale.EN: "Product variant does not belong to the specified product",
    },
    "order_not_found": {
        Locale.RU: "Заказ не найден: проверьте номер заказа и телефон",
        Locale.UZ: "Buyurtma topilmadi: buyurtma raqami va telefon raqamini tekshiring",
        Locale.EN: "Order not found: check the order number and phone",
    },
    "product_not_found": {
        Locale.RU: "Товар не найден",
        Locale.UZ: "Mahsulot topilmadi",
        Locale.EN: "Product not found",
    },
    "empty_order": {
        Locale.RU: "Заказ не может быть пустым",
        Locale.UZ: "Buyurtma bo'sh bo'lishi mumkin emas",
        Locale.EN: "Order cannot be empty",
    },
}


def error_message(key: str, locale: Locale, **params: object) -> str:
    """Резолвит сообщение по ключу и локали; неизвестная локаль -> RU (fallback)."""
    translations = _MESSAGES[key]
    template = translations.get(locale, translations[Locale.RU])
    return template.format(**params)
