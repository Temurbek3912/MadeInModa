"""add payment method and status to orders

Волна 1, п.1.5 техаудита от 2026-07-06: явное решение по оплате
(наложенный платёж) — см. докстринг `PaymentMethod`/`PaymentStatus` в
app/domain/enums.py.

ПРИМЕЧАНИЕ: `alembic revision --autogenerate` также обнаружил несколько
UniqueConstraint (`uq_category_translation`, `uq_product_translation` и
т.д.), объявленных в ORM-моделях, но отсутствующих в фактической схеме
БД — это преexisting дрейф схемы, НЕ относящийся к волне 1/2, сознательно
не включён в эту миграцию (см. итоговое резюме аудита: рекомендуется
отдельная миграция и ревью, почему constraint не проехал раньше).

ВАЖНО про создание ENUM-типов: в отличие от предыдущих миграций (где
enum-колонки были частью `op.create_table(...)` и Postgres TYPE создавался
автоматически как часть DDL таблицы), здесь колонка добавляется в УЖЕ
существующую таблицу — `op.add_column()` с "голым" `sa.Enum(...)` не
создаёт тип сам по себе. Тип создаётся явно через `.create(bind, checkfirst=True)`
до `add_column`, и удаляется явно через `.drop(...)` после `drop_column`
в downgrade.

Revision ID: bcece112035e
Revises: b9031e970a32
Create Date: 2026-07-11 15:20:41.606157

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "bcece112035e"
down_revision: Union[str, None] = "b9031e970a32"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

payment_method_enum = sa.Enum("cash_on_delivery", name="payment_method")
payment_status_enum = sa.Enum("unpaid", "paid", name="payment_status")


def upgrade() -> None:
    bind = op.get_bind()
    payment_method_enum.create(bind, checkfirst=True)
    payment_status_enum.create(bind, checkfirst=True)

    op.add_column(
        "orders",
        sa.Column(
            "payment_method",
            payment_method_enum,
            nullable=False,
            server_default="cash_on_delivery",
        ),
    )
    op.add_column(
        "orders",
        sa.Column(
            "payment_status",
            payment_status_enum,
            nullable=False,
            server_default="unpaid",
        ),
    )
    op.create_index(op.f("ix_orders_payment_status"), "orders", ["payment_status"], unique=False)
    # server_default только для бэкфилла существующих строк — колонки в ORM
    # не задают server_default (значение по умолчанию — забота приложения),
    # убираем его сразу после бэкфилла, чтобы не разойтись с моделью.
    op.alter_column("orders", "payment_method", server_default=None)
    op.alter_column("orders", "payment_status", server_default=None)


def downgrade() -> None:
    op.drop_index(op.f("ix_orders_payment_status"), table_name="orders")
    op.drop_column("orders", "payment_status")
    op.drop_column("orders", "payment_method")

    bind = op.get_bind()
    payment_status_enum.drop(bind, checkfirst=True)
    payment_method_enum.drop(bind, checkfirst=True)
