"""add fulltext search_vector to product_translations

Волна 3, п.D.1 техаудита от 2026-07-06: полнотекстовый поиск по каталогу
(`GET /products?q=...`) — Postgres full-text search на "простой"
(нестемминговой) конфигурации `'simple'`, GIN-индекс на сгенерированную
колонку. Контент трёхъязычный (ru/uz/en), у Postgres нет встроенной
конфигурации для узбекского — стемминг на смеси языков ломает больше
совпадений, чем добавляет, поэтому конфигурация одна на все локали, без
per-locale text search config.

ПРИМЕЧАНИЕ: `alembic revision --autogenerate` снова обнаружил те же
"недостающие" UniqueConstraint на translation-таблицах, что и в предыдущих
миграциях волны 2/3 — по-прежнему ложное срабатывание (Postgres сливает
UNIQUE с PRIMARY KEY на тех же колонках в один индекс), не включено сюда.

Revision ID: 11c301affbc1
Revises: 4a936c16f474
Create Date: 2026-07-14 01:52:27.415539

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "11c301affbc1"
down_revision: Union[str, None] = "4a936c16f474"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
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


def downgrade() -> None:
    op.drop_index("ix_product_translations_search_vector", table_name="product_translations")
    op.drop_column("product_translations", "search_vector")
