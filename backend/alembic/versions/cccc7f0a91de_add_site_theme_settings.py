"""add site_theme_settings singleton table

2026-08-11, фаза "сезоны" (п.B1 плана): первая persisted-настройка сайта
вообще — раньше `SettingsView.tsx` на фронте был нерабочей заглушкой
(`enabled: false`, ничего не сохранялось). `season_override` — NULL режим
"авто" (сезон вычисляется из календарной даты на service-слое, см.
app/services/site_theme_service.py::calculate_calendar_season), непустое
значение — админ форсировал этот сезон вручную. Переиспользуем существующий
Postgres enum-тип `season` (тот же, что у products.season, создан в
b9258d38a346) — `create_type=False`, иначе Alembic попробует создать тип
заново и упадёт на DuplicateObject, раз он уже есть в БД.

Синглтон — ровно одна строка с фиксированным id (не uuid.uuid4() по
умолчанию, как у остальных таблиц с UUIDPrimaryKeyMixin) — вставляется
здесь же, при миграции, а не лениво из кода: приложение полагается на то,
что строка гарантированно существует (SQLAlchemySiteThemeRepository.get()
поднимает RuntimeError, если её нет, — тихое создание на лету замаскировало
бы реальную проблему с непрокаченными миграциями).

Revision ID: cccc7f0a91de
Revises: bbbb946e5559
Create Date: 2026-08-11

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'cccc7f0a91de'
down_revision: Union[str, None] = 'bbbb946e5559'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


SITE_THEME_SETTINGS_ID = '00000000-0000-0000-0000-000000000001'


def upgrade() -> None:
    op.create_table(
        'site_theme_settings',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            'season_override',
            postgresql.ENUM(
                'spring', 'summer', 'autumn', 'winter', 'all', name='season', create_type=False
            ),
            nullable=True,
        ),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.execute(
        f"INSERT INTO site_theme_settings (id, season_override) "
        f"VALUES ('{SITE_THEME_SETTINGS_ID}', NULL)"
    )


def downgrade() -> None:
    op.drop_table('site_theme_settings')
