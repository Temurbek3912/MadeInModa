"""
Общие переиспользуемые Pydantic-валидаторы.

28.08.2026, раздел 12 ТЗ ("проверить ограничения и валидацию во всём
проекте"): выяснилось, что `customer_phone` в заказе (телефон, по которому
курьер реально связывается с покупателем для доставки) не имел НИКАКОЙ
проверки формата — ни на backend (`str, max_length=32` и всё), ни на
frontend (`type="tel"` в HTML не валидирует ничего, это просто подсказка
мобильной клавиатуре показать цифры). Это создавало возможность оформить
заказ с телефоном вида "1" или пустой строкой (после trim) — реальный
риск потерянного заказа, не "бессмысленное ограничение".

Валидация НАМЕРЕННО мягкая — минимум цифр, не привязка к конкретному
формату одной страны: магазин в Фергане, но покупатели вводят номер
по-разному (с +998, с 998, с 8, с пробелами/скобками/дефисами) — жёсткий
regex под один формат отклонял бы часть НАСТОЯЩИХ номеров, а это хуже,
чем пропустить редкий мусор.
"""

from __future__ import annotations

import re
from typing import Annotated

from pydantic import AfterValidator

_PHONE_DIGITS_RE = re.compile(r"\d")
_MIN_PHONE_DIGITS = 7  # короче нет ни одного реального телефонного номера в мире

# Пакет `email-validator` (для pydantic.EmailStr) не установлен — ради
# одной проверки на форме гостевого чек-аута заводить новую зависимость
# (обновление requirements.txt, пересборка Docker-образа) избыточно.
# Простой regex ловит явный мусор ("asdf", "a@b") не строже, чем реально
# нужно — это не банк, а форма заказа в магазине одежды.
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _validate_phone(value: str) -> str:
    value = value.strip()
    digit_count = len(_PHONE_DIGITS_RE.findall(value))
    if digit_count < _MIN_PHONE_DIGITS:
        raise ValueError(
            f"Похоже на неполный номер телефона: нужно минимум {_MIN_PHONE_DIGITS} цифр"
        )
    return value


def _validate_optional_phone(value: str | None) -> str | None:
    if value is None or value.strip() == "":
        return value
    return _validate_phone(value)


def _validate_optional_email(value: str | None) -> str | None:
    if value is None or value.strip() == "":
        return value
    value = value.strip()
    if not _EMAIL_RE.match(value):
        raise ValueError("Похоже на некорректный email")
    return value


# Обязательный телефон (раздел заказа при оформлении — курьеру нужно
# реально дозвониться).
PhoneStr = Annotated[str, AfterValidator(_validate_phone)]

# Необязательный телефон (профиль клиента/сотрудника — валидируем, только
# если что-то вообще ввели; пустая строка/None остаются как есть, это не
# обязательное поле).
OptionalPhoneStr = Annotated[str | None, AfterValidator(_validate_optional_phone)]

# Необязательный email (гостевой чек-аут — не все покупатели его укажут).
OptionalEmailStr = Annotated[str | None, AfterValidator(_validate_optional_email)]
