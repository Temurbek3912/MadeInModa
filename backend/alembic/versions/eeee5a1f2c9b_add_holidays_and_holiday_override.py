"""add holidays table, seed defaults, holiday_override on site_theme_settings

2026-08-11, фаза "сезоны/праздники" (Phase C). Дата хранится как
месяц+день (без года) — праздник повторяется каждый год, см. докстринг
`app/domain/entities/holiday.py`. `end_month/end_day` МЕНЬШЕ
`start_month/start_day` у Нового года намеренно — период оборачивается
через границу года (31 декабря → 1 января), это не опечатка.

Сидируется официальный набор нерабочих праздничных дней Узбекистана на
2026 год (фиксированные даты — из производственного календаря РУз) плюс 2
плавающих религиозных праздника с датами именно на 2026 год (Ро'за хайит
20 марта, Курбан хайит 27 мая — см. Указ Президента №УП-257 от 24.12.2025)
— это единственные два праздника в наборе, которым потребуется РУЧНОЕ
обновление дат в следующем году (лунный календарь, дата ежегодно сдвигается
— см. докстринг services/holiday_service.py). Остальные 7 — фиксированные,
повторяются из года в год без вмешательства.

Revision ID: eeee5a1f2c9b
Revises: dddd3b5c8e12
Create Date: 2026-08-11

"""
from typing import Sequence, Union
import uuid

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'eeee5a1f2c9b'
down_revision: Union[str, None] = 'dddd3b5c8e12'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# (key, name, start_month, start_day, end_month, end_day)
_DEFAULT_HOLIDAYS = [
    ('new_year', 'Новый год', 12, 31, 1, 1),
    ('womens_day', 'День женщин', 3, 8, 3, 8),
    ('navruz', 'Навруз', 3, 21, 3, 21),
    ('memorial_day', 'День Памяти и Почестей', 5, 9, 5, 9),
    ('roza_hayit', 'Ро\u02bbза хайит (Ийд аль-Фитр) \u2014 дата на 2026 год, лунный календарь, обновлять ежегодно', 3, 20, 3, 20),
    ('qurbon_hayit', 'Курбан хайит (Ийд аль-Адха) \u2014 дата на 2026 год, лунный календарь, обновлять ежегодно', 5, 27, 5, 27),
    ('independence_day', 'День Независимости', 9, 1, 9, 1),
    ('teachers_day', 'День учителя и наставника', 10, 1, 10, 1),
    ('constitution_day', 'День Конституции', 12, 8, 12, 8),
]


def upgrade() -> None:
    op.create_table(
        'holidays',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('key', sa.String(length=64), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('start_month', sa.Integer(), nullable=False),
        sa.Column('start_day', sa.Integer(), nullable=False),
        sa.Column('end_month', sa.Integer(), nullable=False),
        sa.Column('end_day', sa.Integer(), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('key', name='uq_holiday_key'),
    )

    holidays_table = sa.table(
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
    op.bulk_insert(
        holidays_table,
        [
            {
                'id': uuid.uuid4(),
                'key': key,
                'name': name,
                'start_month': sm,
                'start_day': sd,
                'end_month': em,
                'end_day': ed,
                'is_active': True,
            }
            for key, name, sm, sd, em, ed in _DEFAULT_HOLIDAYS
        ],
    )

    op.add_column(
        'site_theme_settings',
        sa.Column('holiday_override', postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        'fk_site_theme_settings_holiday_override',
        'site_theme_settings',
        'holidays',
        ['holiday_override'],
        ['id'],
        ondelete='SET NULL',
    )


def downgrade() -> None:
    op.drop_constraint('fk_site_theme_settings_holiday_override', 'site_theme_settings', type_='foreignkey')
    op.drop_column('site_theme_settings', 'holiday_override')
    op.drop_table('holidays')
