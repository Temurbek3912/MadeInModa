"""drop customer_id fk on reviews and favorites

Revision ID: b9031e970a32
Revises: 0233023a61fc
Create Date: 2026-07-02 10:15:00.486516

`customer_id` на `reviews`/`favorites` сейчас — анонимный client-side
идентификатор (см. `useFavorites.ts` на фронте), а не ссылка на реальный
аккаунт покупателя. Требовать существующую строку в `customers` для
каждого такого id физически невозможно без полноценной регистрации
покупателей (вне объёма текущей фазы) — с FK каждый запрос падал бы.
Подробное обоснование — в докстрингах `app/db/models/review.py` и
`app/db/models/favorite.py`.

Примечание: autogenerate дополнительно предложил пересоздать несколько
`uq_*` unique-constraint'ов на таблицах переводов (product/category/store/
image alt) — это ложное срабатывание сравнения схем: эти ограничения уже
обеспечены составным первичным ключом `(entity_id, locale)` на тех же
таблицах (см. Фазу B), Alembic лишь не распознал эквивалентность. Эти
операции сознательно убраны из миграции — единственное реальное изменение
здесь: снятие двух FK.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b9031e970a32'
down_revision: Union[str, None] = '0233023a61fc'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint('favorites_customer_id_fkey', 'favorites', type_='foreignkey')
    op.drop_constraint('reviews_customer_id_fkey', 'reviews', type_='foreignkey')


def downgrade() -> None:
    op.create_foreign_key('reviews_customer_id_fkey', 'reviews', 'customers', ['customer_id'], ['id'])
    op.create_foreign_key(
        'favorites_customer_id_fkey', 'favorites', 'customers', ['customer_id'], ['id'], ondelete='CASCADE'
    )
