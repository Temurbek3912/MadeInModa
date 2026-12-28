"""add google oauth fields to customers

2026-07: Customer/customers-таблица уже существовала («скорлупа» — Фаза B,
без реальной авторизации, см. app/db/models/customer.py). Здесь — то, чего
не хватало для реального входа через Google:

- google_sub — стабильный уникальный идентификатор аккаунта Google (claim
  `sub` из ID-токена). Nullable + unique: если в будущем появится вход по
  email/паролю (см. докстринг customer.py — "вне текущего объёма Фазы B"),
  такие клиенты не будут иметь google_sub, и unique на nullable-колонке в
  Postgres допускает сколько угодно NULL (не конфликтуют между собой).
- avatar_url — claim `picture` из Google, для аватарки на /account.
- last_login_at — тот же паттерн, что и у Employee (см. employees.last_login_at).

Revision ID: 589f86f0734d
Revises: 018fc36f23fd
Create Date: 2026-07-25 07:31:27.571216

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '589f86f0734d'
down_revision: Union[str, None] = '018fc36f23fd'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("customers", sa.Column("google_sub", sa.String(length=255), nullable=True))
    op.add_column("customers", sa.Column("avatar_url", sa.String(length=1000), nullable=True))
    op.add_column(
        "customers", sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.create_index(
        op.f("ix_customers_google_sub"), "customers", ["google_sub"], unique=True
    )
    # email было unique+NOT NULL с самого начала (initial_schema) — для
    # входа через Google это по-прежнему верно (Google всегда отдаёт email),
    # менять не нужно.


def downgrade() -> None:
    op.drop_index(op.f("ix_customers_google_sub"), table_name="customers")
    op.drop_column("customers", "last_login_at")
    op.drop_column("customers", "avatar_url")
    op.drop_column("customers", "google_sub")
