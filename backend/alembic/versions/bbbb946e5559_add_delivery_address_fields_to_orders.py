"""add structured delivery address fields to orders

2026-08-05: раньше структурированного адреса не было вообще — только
свободный текст в `comment`, а реальный адрес доставки уточнял менеджер
по телефону уже ПОСЛЕ оформления заказа (см. app/schemas/order.py,
OrderCreateInput.comment). Это не бага-исправление, а новая возможность —
пять новых nullable-колонок, ничего существующего не меняется и не
удаляется.

Nullable, а не NOT NULL — совместимость с уже существующими заказами
(и позволяет чекауту продолжать принимать заказ, даже если фронт ещё не
обновлён/собран заново на клиенте с устаревшим кэшем).

Revision ID: bbbb946e5559
Revises: 589f86f0734d
Create Date: 2026-08-05

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'bbbb946e5559'
down_revision: Union[str, None] = '589f86f0734d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("delivery_city", sa.String(length=120), nullable=True))
    op.add_column("orders", sa.Column("delivery_street", sa.String(length=255), nullable=True))
    op.add_column("orders", sa.Column("delivery_building", sa.String(length=50), nullable=True))
    op.add_column("orders", sa.Column("delivery_apartment", sa.String(length=50), nullable=True))
    op.add_column("orders", sa.Column("delivery_landmark", sa.String(length=255), nullable=True))


def downgrade() -> None:
    op.drop_column("orders", "delivery_landmark")
    op.drop_column("orders", "delivery_apartment")
    op.drop_column("orders", "delivery_building")
    op.drop_column("orders", "delivery_street")
    op.drop_column("orders", "delivery_city")
