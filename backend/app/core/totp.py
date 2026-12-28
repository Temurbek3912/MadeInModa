"""
TOTP (RFC 6238) — опциональный второй фактор аутентификации (волна 3,
п.B.4 техаудита от 2026-07-06).

Тонкая обёртка над `pyotp`, а не прямое использование библиотеки по всему
коду — та же причина, что и у `app/core/security.py`: параметры (длина
кода, окно допустимого рассинхрона часов) закреплены явно в одном месте,
а не разбросаны как аргументы по вызовам.

`valid_window=1` — принимает код из текущего 30-секундного окна ИЛИ одного
соседнего (±30 сек) — компенсирует небольшой рассинхрон часов между
сервером и приложением-аутентификатором на телефоне пользователя (Google
Authenticator/Authy и т.п.), не расширяя окно атаки подбором далеко за
пределы разумного.
"""

import pyotp

_ISSUER_NAME = "Made in Moda"
_VALID_WINDOW = 1  # ±1 шаг по 30 секунд


def generate_secret() -> str:
    """Base32-секрет (совместим с любым TOTP-приложением, следующим RFC 6238)."""
    return pyotp.random_base32()


def provisioning_uri(secret: str, *, account_login: str) -> str:
    """
    `otpauth://` URI для QR-кода — фронтенд рендерит его в QR (например,
    через `qrcode.react`), сканируется приложением-аутентификатором.
    Секрет в явном виде тоже нужен показать рядом с QR — для ручного ввода,
    если сканирование недоступно (стандартная практика для TOTP-онбординга).
    """
    return pyotp.totp.TOTP(secret).provisioning_uri(name=account_login, issuer_name=_ISSUER_NAME)


def verify_code(secret: str, code: str) -> bool:
    return pyotp.TOTP(secret).verify(code, valid_window=_VALID_WINDOW)
