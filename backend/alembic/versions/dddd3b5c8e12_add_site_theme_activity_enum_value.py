"""add site_theme value to activity_entity_type enum

2026-08-11, фаза "сезоны": ActivityLogService.record_change() у
SiteThemeService (см. app/services/site_theme_service.py) пишет
`entity_type=ActivityEntityType.SITE_THEME` — без этой миграции INSERT
падает с `InvalidTextRepresentationError` (значения 'site_theme' нет в
Postgres enum `activity_entity_type`, хотя в Python-энуме
`app/domain/enums.py::ActivityEntityType` оно уже добавлено).

`ALTER TYPE ... ADD VALUE` в PG16 разрешён внутри транзакции, но новое
значение нельзя ИСПОЛЬЗОВАТЬ в той же транзакции, в которой его добавили —
это не проблема здесь: сама миграция только добавляет значение и ничего
им не пишет, первая реальная запись случится в отдельной, последующей
транзакции (обычный HTTP-запрос).

downgrade() не удаляет значение обратно — Postgres не поддерживает
`ALTER TYPE ... DROP VALUE` вообще (нет такой операции), общепринятая
практика — оставлять неиспользуемое значение как есть при откате, а не
пересоздавать весь enum-тип ради отката одной строки.

Revision ID: dddd3b5c8e12
Revises: cccc7f0a91de
Create Date: 2026-08-11

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'dddd3b5c8e12'
down_revision: Union[str, None] = 'cccc7f0a91de'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TYPE activity_entity_type ADD VALUE IF NOT EXISTS 'site_theme'")


def downgrade() -> None:
    # См. докстринг выше — Postgres не умеет ALTER TYPE ... DROP VALUE.
    pass
