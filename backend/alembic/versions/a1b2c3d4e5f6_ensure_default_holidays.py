"""ensure the 9 default holidays exist (holidays are now edit-only)

25.10.2026 — владелец потребовал, чтобы праздники нельзя было ни добавлять,
ни удалять, только менять (см. `app/api/v1/routers/holidays.py`). Раньше
удаление было доступно, поэтому на какой-то базе любой из девяти
стандартных праздников мог быть удалён — а вернуть его после закрытия
`POST /holidays` стало бы нечем. Эта миграция возвращает недостающие.

Вставка идемпотентна и НИЧЕГО не перезаписывает: `INSERT ... ON CONFLICT
(key) DO NOTHING` — праздник, который есть (в том числе отредактированный
владельцем: другие даты, своё название, музыка), остаётся как есть.
Праздники, добавленные владельцем вручную раньше (`valentines_day` и т.п.),
тоже не трогаются — они остаются в списке и их можно менять или выключить.

Единственная правка существующих строк — длинные названия двух плавающих
праздников. Первая миграция (eeee5a1f2c9b) записала в `name` служебную
приписку «— дата на 2026 год, лунный календарь, обновлять ежегодно»; теперь
эта подсказка показывается в интерфейсе отдельной пометкой, а название
чистое. Меняется только строка, ТОЧНО совпадающая с исходной из первой
миграции: если владелец уже переименовал праздник — его название не трогаем.

downgrade — no-op: после апгрейда нельзя отличить вставленные этой миграцией
строки от пользовательских (и удалять праздники при откате нельзя — на них
может ссылаться `site_theme_settings.holiday_override`).

Revision ID: a1b2c3d4e5f6
Revises: aaaa1f4c7e21
Create Date: 2026-10-25

"""
from typing import Sequence, Union
import uuid

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = 'aaaa1f4c7e21'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# (key, name, start_month, start_day, end_month, end_day) — копия набора из
# eeee5a1f2c9b с чистыми названиями двух плавающих праздников. Копия, а не
# импорт из приложения: миграция не должна менять смысл, когда меняется код.
DEFAULT_HOLIDAYS = [
    ('new_year', 'Новый год', 12, 31, 1, 1),
    ('womens_day', 'День женщин', 3, 8, 3, 8),
    ('navruz', 'Навруз', 3, 21, 3, 21),
    ('memorial_day', 'День Памяти и Почестей', 5, 9, 5, 9),
    ('roza_hayit', 'Роʻза хайит (Ийд аль-Фитр)', 3, 20, 3, 20),
    ('qurbon_hayit', 'Курбан хайит (Ийд аль-Адха)', 5, 27, 5, 27),
    ('independence_day', 'День Независимости', 9, 1, 9, 1),
    ('teachers_day', 'День учителя и наставника', 10, 1, 10, 1),
    ('constitution_day', 'День Конституции', 12, 8, 12, 8),
]

# key -> (старое название из eeee5a1f2c9b, новое чистое название)
_OLD_LONG_NAMES = {
    'roza_hayit': (
        'Роʻза хайит (Ийд аль-Фитр) — дата на 2026 год, лунный календарь, обновлять ежегодно',
        'Роʻза хайит (Ийд аль-Фитр)',
    ),
    'qurbon_hayit': (
        'Курбан хайит (Ийд аль-Адха) — дата на 2026 год, лунный календарь, обновлять ежегодно',
        'Курбан хайит (Ийд аль-Адха)',
    ),
}


def ensure_default_holidays(connection: sa.engine.Connection) -> int:
    """Возвращает, сколько праздников было вставлено (вынесено в функцию ради теста)."""
    holidays = sa.table(
        'holidays',
        sa.column('id', postgresql.UUID(as_uuid=True)),
        sa.column('key', sa.String),
        sa.column('name', sa.String),
        sa.column('start_month', sa.Integer),
        sa.column('start_day', sa.Integer),
        sa.column('end_month', sa.Integer),
        sa.column('end_day', sa.Integer),
        sa.column('is_active', sa.Boolean),
    )

    inserted = 0
    for key, name, sm, sd, em, ed in DEFAULT_HOLIDAYS:
        stmt = (
            postgresql.insert(holidays)
            .values(
                id=uuid.uuid4(),
                key=key,
                name=name,
                start_month=sm,
                start_day=sd,
                end_month=em,
                end_day=ed,
                is_active=True,
            )
            .on_conflict_do_nothing(index_elements=['key'])
        )
        inserted += connection.execute(stmt).rowcount

    for key, (old_name, new_name) in _OLD_LONG_NAMES.items():
        connection.execute(
            sa.update(holidays)
            .where(holidays.c.key == key, holidays.c.name == old_name)
            .values(name=new_name)
        )
    return inserted


def upgrade() -> None:
    ensure_default_holidays(op.get_bind())


def downgrade() -> None:
    # См. докстринг: безопасно откатить нельзя (и не нужно) — оставляем как есть.
    pass
