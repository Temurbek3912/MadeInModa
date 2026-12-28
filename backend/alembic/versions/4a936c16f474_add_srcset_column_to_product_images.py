"""add srcset column to product_images

Волна 3, п.C.3 техаудита от 2026-07-06: адаптивные изображения — несколько
размеров (JPEG+WebP) для `<img srcset>`, генерируются `ImageUploadService`.
JSONB: список объектов `{width, url, urlWebp}`, см. докстринг колонки в
app/db/models/product.py.

ПРИМЕЧАНИЕ: `alembic revision --autogenerate` снова обнаружил те же
"недостающие" UniqueConstraint на translation-таблицах, что и в предыдущих
миграциях волны 2/3 — по-прежнему ложное срабатывание (Postgres сливает
UNIQUE с PRIMARY KEY на тех же колонках в один индекс), не включено сюда.

Revision ID: 4a936c16f474
Revises: 69d016c88294
Create Date: 2026-07-13 09:12:47.331509

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "4a936c16f474"
down_revision: Union[str, None] = "69d016c88294"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "product_images", sa.Column("srcset", postgresql.JSONB(astext_type=sa.Text()), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("product_images", "srcset")
