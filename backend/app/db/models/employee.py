"""
ORM-модели сотрудника. Зеркало `Employee.ts`.

Ключевое архитектурное решение: `Employee` и `EmployeeCredential` — ДВЕ
отдельные таблицы без ORM-`relationship()` между ними. Это не недосмотр —
это прямое продолжение паттерна, который уже есть на фронте (пароль
сотрудника хранится в изолированном хранилище, полностью отдельно от
объекта Employee). Здесь это усилено на уровне БД:
- Обычный `SELECT * FROM employees` физически не может вернуть хеш пароля —
  его там нет в принципе, а не просто "не выбрана колонка".
- Чтобы прочитать хеш, нужен отдельный явный запрос к `employee_credentials`
  по `employee_id` — это происходит только в Auth-репозитории (Фаза D),
  никогда в обычном EmployeeRepository.

Owner хранится как обычная строка в `employees` с `role = RoleName.OWNER`
(подтверждённое решение) — отдельной таблицы для владельца нет.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.mixins import SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.db.sa_enums import RoleNameType
from app.domain.enums import RoleName


class Employee(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "employees"

    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    login: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    role: Mapped[RoleName] = mapped_column(RoleNameType, nullable=False, index=True)
    store_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("stores.id"), nullable=True, index=True
    )
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    # Permission хранится как массив строк (а не M2M-таблица permissions): права
    # назначаются точечно поверх ROLE_DEFAULT_PERMISSIONS (см. employee.py
    # domain-слоя) и редко требуют реляционных запросов "найти всех с правом X" —
    # ARRAY проще и быстрее для типичного доступа "права конкретного сотрудника".
    permissions: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class EmployeeCredential(Base):
    """
    Секрет сотрудника. `employee_id` — одновременно PK и FK (строго один-к-одному).
    Нет `relationship()` к Employee и обратно — см. докстринг модуля.
    """

    __tablename__ = "employee_credentials"

    employee_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("employees.id", ondelete="CASCADE"), primary_key=True
    )
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    password_changed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    # Волна 3, п.B.4 техаудита от 2026-07-06: опциональный второй фактор
    # (TOTP, RFC 6238) — тот же принцип изоляции секрета, что и у пароля.
    # `totp_secret` хранится в базовом (не хешированном) виде — в отличие от
    # пароля, TOTP-алгоритм должен вычислять HMAC от САМОГО секрета на
    # каждой проверке, поэтому хешировать его нельзя технически (не то же
    # самое, что "менее безопасно": секрет всё равно физически отделён от
    # Employee той же изоляцией таблиц). Продакшен-усиление на будущее —
    # шифрование этого поля на уровне приложения (KMS/Vault), не входит в
    # объём волны 3 (см. README).
    #
    # `totp_enabled=False` при заполненном `totp_secret` — состояние
    # "включение начато, ещё не подтверждено первым верным кодом"
    # (`POST /auth/2fa/setup` -> `POST /auth/2fa/confirm`), а не "выключено
    # после использования".
    totp_secret: Mapped[str | None] = mapped_column(String(64), nullable=True)
    totp_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
