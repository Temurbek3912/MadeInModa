"""add holiday value to activity_entity_type enum

2026-08-11, фаза "сезоны/праздники" (Phase C): HolidayService.create/
update/remove пишут `entity_type=ActivityEntityType.HOLIDAY` — без этой
миграции INSERT падает с `InvalidTextRepresentationError` (значения
'holiday' нет в Postgres enum `activity_entity_type`), хотя в Python-энуме
`app/domain/enums.py::ActivityEntityType` оно уже добавлено. Та же самая
ошибка, что уже была поймана и исправлена для 'site_theme' в dddd3b5c8e12 —
не учёл во второй раз при добавлении HOLIDAY и снова не написал парную
миграцию сразу; стоит помнить об этом при добавлении любого следующего
значения ActivityEntityType.

См. докстринг dddd3b5c8e12 про `ALTER TYPE ... ADD VALUE` внутри
транзакции (разрешено в PG16, значение просто нельзя использовать в ЭТОЙ
ЖЕ транзакции) и про отсутствие поддержки DROP VALUE в downgrade().

Revision ID: ffff9c4e7a03
Revises: eeee5a1f2c9b
Create Date: 2026-08-11

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'ffff9c4e7a03'
down_revision: Union[str, None] = 'eeee5a1f2c9b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TYPE activity_entity_type ADD VALUE IF NOT EXISTS 'holiday'")


def downgrade() -> None:
    pass
