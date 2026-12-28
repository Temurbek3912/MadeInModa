"""add music url fields for seasons and holidays

2026-08-11, Phase D (по запросу владельца): "нет пока что готовой музыки,
просто подготовить кнопку музыки, я потом вставлю сам". Владелец сам
вставит ссылки на аудиофайлы позже (через админку) — здесь только
инфраструктура хранения: 4 отдельных nullable-поля под сезоны прямо на
синглтоне `site_theme_settings` (не отдельная таблица — сезонов ровно 4 и
не будет больше, заводить CRUD-таблицу ради 4 строк избыточно), и одно
поле `music_url` на `holidays` (там уже есть строка на каждый праздник,
естественное место). Все поля NULL по умолчанию — кнопка музыки на сайте
должна корректно работать (быть неактивной) и без единого заполненного
трека, см. app/schemas/site_theme.py::SiteThemeDTO.music_url.

Revision ID: bbbc4d8e21f7
Revises: aaab1e2f9c31
Create Date: 2026-08-11

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'bbbc4d8e21f7'
down_revision: Union[str, None] = 'aaab1e2f9c31'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    for season in ('spring', 'summer', 'autumn', 'winter'):
        op.add_column(
            'site_theme_settings',
            sa.Column(f'music_url_{season}', sa.String(length=1000), nullable=True),
        )
    op.add_column('holidays', sa.Column('music_url', sa.String(length=1000), nullable=True))


def downgrade() -> None:
    op.drop_column('holidays', 'music_url')
    for season in ('spring', 'summer', 'autumn', 'winter'):
        op.drop_column('site_theme_settings', f'music_url_{season}')
