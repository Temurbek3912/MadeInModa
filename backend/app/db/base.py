"""
Базовая инфраструктура SQLAlchemy 2.0 (async).

Важно для горизонтального масштабирования: само приложение не хранит
никакого состояния между запросами — вся persistence идёт через Postgres
(этот файл) и Redis (refresh-токены, Фаза D). Можно поднять любое
количество реплик `api`-контейнера за балансировщиком без sticky-сессий.

ORM-модели (Фаза B) объявляются как `class Product(Base): ...` —
сейчас Base пустой, реальные таблицы появятся в следующей фазе.

Волна 3, п.C.2 техаудита от 2026-07-06: `replica_engine`/`get_read_db` —
готовность к read-реплике НА УРОВНЕ КОДА. Без реального
`DATABASE_URL_REPLICA` в `.env` это тот же самый Postgres, что и `engine`
(см. `Settings.database_url_for_reads`) — то есть ничего не меняется в
поведении сейчас, но каталог/поиск (см. `app/core/deps.py`:
`get_product_service_readonly`/`get_category_service_readonly`) уже готовы
переключиться на реальную реплику одной переменной окружения, без правок
кода. Мутирующие и требующие строгой консистентности пути (оформление
заказа — резолвинг цены/остатка прямо перед списанием, админ-CRUD) НЕ
переведены на реплику и продолжают использовать основной `engine` — чтение
чуть устаревших данных неприемлемо именно там.
"""

from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings

engine = create_async_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,  # переживает обрыв соединения с БД без падения процесса
    future=True,
    # Волна 3, п.B.2 техаудита от 2026-07-06: раньше — значения SQLAlchemy по
    # умолчанию (`pool_size=5`, `max_overflow=10`), рассчитанные на разработку,
    # а не на несколько реплик API под нагрузкой. Теперь — явно из настроек;
    # при горизонтальном масштабировании считать
    # `DB_POOL_SIZE × количество реплик < max_connections` в Postgres.
    pool_size=settings.DB_POOL_SIZE,
    max_overflow=settings.DB_MAX_OVERFLOW,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    autoflush=False,
    expire_on_commit=False,
    class_=AsyncSession,
)

# Волна 3, п.C.2: отдельный движок для read-only путей (каталог/поиск).
# Одинаковый URL с `engine`, пока `DATABASE_URL_REPLICA` не задан — см.
# докстринг модуля выше.
replica_engine = create_async_engine(
    settings.database_url_for_reads,
    pool_pre_ping=True,
    future=True,
    pool_size=settings.DB_POOL_SIZE,
    max_overflow=settings.DB_MAX_OVERFLOW,
)

AsyncSessionLocalReplica = async_sessionmaker(
    bind=replica_engine,
    autoflush=False,
    expire_on_commit=False,
    class_=AsyncSession,
)


class Base(DeclarativeBase):
    """Общий базовый класс для всех ORM-моделей (app/db/models/*, начиная с Фазы B)."""


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency: одна сессия на запрос (основная БД), гарантированно закрывается."""
    async with AsyncSessionLocal() as session:
        yield session


async def get_read_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency: сессия на реплике для read-only путей (см. докстринг модуля)."""
    async with AsyncSessionLocalReplica() as session:
        yield session
