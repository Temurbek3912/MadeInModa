"""add composition and care instructions to product translations

2026-07, фаза 1 п.6 бэклога: раньше состав ткани и уход были одним
захардкоженным текстом на ВСЕ товары на фронте (ProductPageClient.tsx),
неправда для конкретного товара. Nullable по духу (NOT NULL + '' по
умолчанию, тот же паттерн, что и у уже существующего description) —
~10 000 существующих товаров не ломаются отсутствием значения,
заполняется владельцем постепенно через админку.

Заодно (та же таблица, та же миграция) — search_vector (волна 3, п.D.1
техаудита) пересоздан с учётом двух новых полей: Postgres не поддерживает
ALTER выражения GENERATED ALWAYS AS на месте, только drop+recreate.
Покупатель, ищущий "хлопок"/"шерсть", теперь находит товары по составу
ткани, а не только по названию/описанию.

Revision ID: 018fc36f23fd
Revises: 11c301affbc1
Create Date: 2026-07-24 01:06:07.342882

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '018fc36f23fd'
down_revision: Union[str, None] = '11c301affbc1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "product_translations",
        sa.Column("composition", sa.Text(), nullable=False, server_default=""),
    )
    op.add_column(
        "product_translations",
        sa.Column("care_instructions", sa.Text(), nullable=False, server_default=""),
    )

    # search_vector должен ссылаться на новые колонки — Postgres не даёт
    # ALTER выражение GENERATED ALWAYS AS на месте, поэтому drop+recreate.
    op.drop_index("ix_product_translations_search_vector", table_name="product_translations")
    op.drop_column("product_translations", "search_vector")
    op.add_column(
        "product_translations",
        sa.Column(
            "search_vector",
            postgresql.TSVECTOR(),
            sa.Computed(
                "to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(description, '') "
                "|| ' ' || coalesce(composition, '') || ' ' || coalesce(care_instructions, ''))",
                persisted=True,
            ),
            nullable=True,
        ),
    )
    op.create_index(
        "ix_product_translations_search_vector",
        "product_translations",
        ["search_vector"],
        unique=False,
        postgresql_using="gin",
    )


def downgrade() -> None:
    op.drop_index("ix_product_translations_search_vector", table_name="product_translations")
    op.drop_column("product_translations", "search_vector")
    op.add_column(
        "product_translations",
        sa.Column(
            "search_vector",
            postgresql.TSVECTOR(),
            sa.Computed(
                "to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(description, ''))",
                persisted=True,
            ),
            nullable=True,
        ),
    )
    op.create_index(
        "ix_product_translations_search_vector",
        "product_translations",
        ["search_vector"],
        unique=False,
        postgresql_using="gin",
    )

    op.drop_column("product_translations", "care_instructions")
    op.drop_column("product_translations", "composition")
