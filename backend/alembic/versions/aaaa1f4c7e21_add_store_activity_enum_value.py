"""add store value to activity_entity_type enum

23.09.2026, CRUD магазинов из админки (StoreService.create/update/remove
пишут `entity_type=ActivityEntityType.STORE`) — без этой миграции INSERT
падает с `InvalidTextRepresentationError` ('store' нет в Postgres enum
activity_entity_type), хотя в Python-энуме app/domain/enums.py уже
добавлено. Та же самая ошибка, что уже дважды ловилась раньше (см.
докстринги dddd3b5c8e12 для 'site_theme' и ffff9c4e7a03 для 'holiday',
последний прямо предупреждает не забыть об этом при добавлении СЛЕДУЮЩЕГО
значения — не забыл в этот раз).

Revision ID: aaaa1f4c7e21
Revises: cccd6f3a58e0
Create Date: 2026-09-23

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'aaaa1f4c7e21'
down_revision: Union[str, None] = 'cccd6f3a58e0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TYPE activity_entity_type ADD VALUE IF NOT EXISTS 'store'")


def downgrade() -> None:
    pass
