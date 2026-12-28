"""add applied_at to discounts

2026-08-11, скидки на срок (по запросу владельца): нужно знать, УЖЕ ли
скидка применена к цене товара (переставила variant.price/compare_at_price)
или ещё нет — чтобы фоновая сверка (DiscountService.reconcile_due_discounts,
см. app/services/discount_service.py) не применяла её повторно и знала,
когда пора откатывать обратно. NULL — ещё не применена (ждёт starts_at);
не NULL — применена в это время, ends_at ещё не наступил или уже
откатывается.

Revision ID: aaab1e2f9c31
Revises: ffff9c4e7a03
Create Date: 2026-08-11

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'aaab1e2f9c31'
down_revision: Union[str, None] = 'ffff9c4e7a03'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('discounts', sa.Column('applied_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column('discounts', 'applied_at')
