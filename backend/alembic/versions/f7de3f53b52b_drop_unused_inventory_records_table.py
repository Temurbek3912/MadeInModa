"""drop unused inventory_records table

Волна 3, п.B.1 техаудита от 2026-07-06: `InventoryRecord` (остаток по
складам) существовал в схеме, но не был подключён ни к одному репозиторию/
сервису — "спроектировано, но не построено" (0 обращений за пределами
собственного модуля). Построение реальной пер-складской логики требует
бизнес-решения, которое нельзя принять за пользователя молча (например:
какой склад обслуживает онлайн-заказ, если складов несколько?) — поэтому
выбран явный вариант из аудита "либо удалить" вместо полумер.

ПРИМЕЧАНИЕ: `alembic revision --autogenerate` также обнаружил те же
"недостающие" UniqueConstraint на translation-таблицах, что и в миграции
`bcece112035e` — это по-прежнему ложное срабатывание (Postgres сливает
UNIQUE с PRIMARY KEY на тех же колонках в один индекс), не включено сюда
по тем же причинам.

Revision ID: f7de3f53b52b
Revises: bcece112035e
Create Date: 2026-07-12 14:31:23.526272

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "f7de3f53b52b"
down_revision: Union[str, None] = "bcece112035e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_index("ix_inventory_records_store_id", table_name="inventory_records")
    op.drop_index("ix_inventory_records_variant_id", table_name="inventory_records")
    op.drop_table("inventory_records")


def downgrade() -> None:
    op.create_table(
        "inventory_records",
        sa.Column("variant_id", sa.UUID(), autoincrement=False, nullable=False),
        sa.Column("store_id", sa.UUID(), autoincrement=False, nullable=False),
        sa.Column("quantity", sa.INTEGER(), autoincrement=False, nullable=False),
        sa.Column("reserved_quantity", sa.INTEGER(), autoincrement=False, nullable=False),
        sa.Column("id", sa.UUID(), autoincrement=False, nullable=False),
        sa.Column(
            "created_at",
            postgresql.TIMESTAMP(timezone=True),
            server_default=sa.text("now()"),
            autoincrement=False,
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            postgresql.TIMESTAMP(timezone=True),
            server_default=sa.text("now()"),
            autoincrement=False,
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["store_id"], ["stores.id"], name="inventory_records_store_id_fkey"
        ),
        sa.ForeignKeyConstraint(
            ["variant_id"],
            ["product_variants.id"],
            name="inventory_records_variant_id_fkey",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="inventory_records_pkey"),
        sa.UniqueConstraint(
            "variant_id",
            "store_id",
            name="uq_inventory_variant_store",
            postgresql_include=[],
            postgresql_nulls_not_distinct=False,
        ),
    )
    op.create_index(
        "ix_inventory_records_variant_id", "inventory_records", ["variant_id"], unique=False
    )
    op.create_index(
        "ix_inventory_records_store_id", "inventory_records", ["store_id"], unique=False
    )
