"""add categories.image_url (category photo instead of the emoji icon)

29.10.2026 — владелец попросил: «в категориях чтобы можно было вставлять
фото вместо иконки». Колонка `categories.image_url` — необязательная
(`NULL` = фото нет, на сайте показывается прежняя иконка-emoji на цветном
фоне), поэтому все уже существующие категории продолжают выглядеть как раньше,
данные не переписываются. Хранится относительный путь `/media/…` (его
достраивает frontend под адрес backend'а — см. `frontend/src/lib/media.ts`)
или обычная http(s)-ссылка.

downgrade снимает колонку; загруженные файлы в `MEDIA_ROOT` не трогаются.

Revision ID: b4c5d6e7f8a9
Revises: a1b2c3d4e5f6
Create Date: 2026-10-29

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b4c5d6e7f8a9'
down_revision: Union[str, None] = 'a1b2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('categories', sa.Column('image_url', sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column('categories', 'image_url')
