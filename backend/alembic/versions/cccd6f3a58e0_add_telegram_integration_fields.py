"""add telegram integration fields (orders.dispatched_at, customers.telegram_*)

2026-08-11, Telegram-интеграция (по запросу владельца, два отдельных бота —
сотрудникам и клиентам):

`orders.dispatched_at` — НЕЗАВИСИМОЕ от `OrderStatus` измерение (тот же
принцип, что уже применён к `payment_status`, см. докстринг PaymentStatus
в domain/enums.py) — момент, когда сотрудник вручную отметил передачу
заказа во внешнюю службу доставки (BTS и подобные — без API-интеграции,
узнать о реальной доставке неоткуда, кроме как спросить). NULL — ещё не
передан (или доставка вообще не требуется — самовывоз).

`customers.telegram_chat_id`/`telegram_link_token` — привязка клиентского
Telegram-аккаунта: клиент запрашивает диплинк (генерируется token), переходит
в бота, отправляет /start <token> — вебхук находит клиента по token,
сохраняет chat_id, очищает token. См. докстринг
app/api/v1/routers/telegram_webhook.py.

Revision ID: cccd6f3a58e0
Revises: bbbc4d8e21f7
Create Date: 2026-08-11

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'cccd6f3a58e0'
down_revision: Union[str, None] = 'bbbc4d8e21f7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('orders', sa.Column('dispatched_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('customers', sa.Column('telegram_chat_id', sa.String(length=64), nullable=True))
    op.add_column(
        'customers', sa.Column('telegram_link_token', sa.String(length=64), nullable=True)
    )
    op.create_index(
        'ix_customers_telegram_link_token', 'customers', ['telegram_link_token'], unique=True
    )


def downgrade() -> None:
    op.drop_index('ix_customers_telegram_link_token', table_name='customers')
    op.drop_column('customers', 'telegram_link_token')
    op.drop_column('customers', 'telegram_chat_id')
    op.drop_column('orders', 'dispatched_at')
