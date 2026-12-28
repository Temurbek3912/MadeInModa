"""
ORM-модель настроек оформления сайта. Зеркало `SiteThemeSettings.ts`.

Синглтон: ровно одна строка с фиксированным id (`SITE_THEME_SETTINGS_ID`,
вставляется миграцией `op.execute(insert(...))`, не через ORM-default
`uuid.uuid4` из `UUIDPrimaryKeyMixin`). Репозиторий всегда читает/пишет
именно эту строку — см. докстринг в `repositories/sqlalchemy/site_theme_repository.py`
про то, почему выбран этот способ, а не отдельная таблица key-value настроек.
"""

from __future__ import annotations

import uuid

from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.mixins import TimestampMixin
from app.db.sa_enums import SeasonType
from app.domain.enums import Season

# 2026-08-11: константа, а не uuid.uuid4() по умолчанию — ровно одна строка
# в таблице, и репозиторий всегда обращается по этому конкретному id.
SITE_THEME_SETTINGS_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")


class SiteThemeSettings(TimestampMixin, Base):
    __tablename__ = "site_theme_settings"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True)
    # NULL = режим "авто" (вычисляется из календаря на service-слое).
    # Значение 'all' сюда не пишется приложением (см. докстринг в
    # domain/entities/site_theme.py) — на уровне колонки это не запрещено
    # (переиспользуем тот же Postgres enum `season`, что и у Product.season,
    # заводить почти дублирующий тип ради одного исключённого значения не
    # стоило), запрет — на Pydantic-схеме.
    season_override: Mapped[Season | None] = mapped_column(SeasonType, nullable=True)
    # 2026-08-11, Phase C: NULL = авто (определяется по датам, см.
    # holiday_service.py). ON DELETE SET NULL — если удалить праздник,
    # который сейчас форсирован вручную, настройка тихо откатывается в
    # "авто", а не оставляет "битую" ссылку на несуществующий праздник.
    holiday_override: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("holidays.id", ondelete="SET NULL"), nullable=True
    )
    # 2026-08-11, Phase D: по одному треку на сезон — не отдельная таблица
    # (сезонов ровно 4, не будет больше), см. докстринг миграции
    # bbbc4d8e21f7. NULL — трек ещё не загружен (владелец добавит сам
    # позже), кнопка музыки на сайте в этом случае неактивна для
    # соответствующего сезона.
    music_url_spring: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    music_url_summer: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    music_url_autumn: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    music_url_winter: Mapped[str | None] = mapped_column(String(1000), nullable=True)
