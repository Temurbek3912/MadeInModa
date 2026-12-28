"""add totp fields to employee_credentials

Волна 3, п.B.4 техаудита от 2026-07-06: опциональный второй фактор (TOTP,
RFC 6238) для сотрудников — см. докстринг `EmployeeCredential` в
app/db/models/employee.py.

ПРИМЕЧАНИЕ: `alembic revision --autogenerate` снова обнаружил те же
"недостающие" UniqueConstraint на translation-таблицах, что и в миграциях
bcece112035e/f7de3f53b52b — по-прежнему ложное срабатывание (Postgres
сливает UNIQUE с PRIMARY KEY на тех же колонках в один индекс), не
включено сюда по тем же причинам.

Revision ID: 69d016c88294
Revises: f7de3f53b52b
Create Date: 2026-07-12 16:04:11.842057

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "69d016c88294"
down_revision: Union[str, None] = "f7de3f53b52b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "employee_credentials", sa.Column("totp_secret", sa.String(length=64), nullable=True)
    )
    op.add_column(
        "employee_credentials",
        sa.Column("totp_enabled", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    # server_default только для бэкфилла существующих строк — ORM не задаёт
    # его (см. миграцию bcece112035e с тем же паттерном для payment_status).
    op.alter_column("employee_credentials", "totp_enabled", server_default=None)


def downgrade() -> None:
    op.drop_column("employee_credentials", "totp_enabled")
    op.drop_column("employee_credentials", "totp_secret")
