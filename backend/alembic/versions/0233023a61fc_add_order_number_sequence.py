"""add order number sequence

Revision ID: 0233023a61fc
Revises: b9258d38a346
Create Date: 2026-07-02 03:56:45.077011

Не связано с ORM-моделью — эта последовательность используется только
`SQLAlchemyOrderRepository.create()` для атомарной, гонко-безопасной
генерации `order_number` (`#1001`, `#1002`, ...). Порт формата номера из
`LocalOrderRepository.ts` (`#${1000 + orders.length + 1}`), но без
свойственной localStorage-версии гонки: `orders.length + 1` небезопасен
при параллельных запросах (два заказа могут одновременно прочитать
одинаковую длину и получить одинаковый номер) — Postgres `SEQUENCE`
атомарен на уровне БД и исключает эту гонку в принципе.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0233023a61fc'
down_revision: Union[str, None] = 'b9258d38a346'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE SEQUENCE order_number_seq START WITH 1001 INCREMENT BY 1")


def downgrade() -> None:
    op.execute("DROP SEQUENCE IF EXISTS order_number_seq")
