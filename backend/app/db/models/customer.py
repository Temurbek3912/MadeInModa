"""
ORM-модель покупателя. Зеркало `Customer.ts`.

passwordHash НЕ хранится в этой таблице — когда появится регистрация
покупателей по email/паролю (вне текущего объёма), пароль будет жить в
отдельной таблице `customer_credentials`, по аналогии с `employee_credentials`
(см. app/db/models/employee.py) — та же причина: секрет не должен быть
физически достижим через обычный select сущности.

2026-07: google_sub/avatar_url/last_login_at — вход через Google Identity
Services (см. app/services/customer_auth_service.py). У покупателя нет
пароля вообще — Google уже подтвердил личность, поэтому даже отдельная
credentials-таблица (как у Employee) здесь не нужна.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.mixins import SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.db.sa_enums import LocaleType
from app.domain.enums import DEFAULT_LOCALE, Locale


class Customer(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "customers"

    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    preferred_locale: Mapped[Locale] = mapped_column(
        LocaleType, nullable=False, default=DEFAULT_LOCALE
    )
    # Nullable+unique: см. докстринг миграции 589f86f0734d — будущие
    # email/password-клиенты (вне текущего объёма) не будут иметь google_sub.
    google_sub: Mapped[str | None] = mapped_column(
        String(255), unique=True, index=True, nullable=True
    )
    avatar_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # 2026-08-11: см. докстринг в domain/entities/customer.py. Индекс на
    # telegram_link_token — вебхук ищет клиента ИМЕННО по этому полю на
    # каждый /start, а не по id (клиент неизвестен системе до этого момента).
    telegram_chat_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    telegram_link_token: Mapped[str | None] = mapped_column(
        String(64), unique=True, index=True, nullable=True
    )
