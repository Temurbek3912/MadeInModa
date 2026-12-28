"""
Общая конфигурация pytest.

КРИТИЧНО: переменные окружения для тестовой БД/Redis устанавливаются В САМОМ
НАЧАЛЕ этого файла, ДО любого `from app...` импорта. `app.core.config.settings`
создаётся один раз при первом импорте модуля (`@lru_cache`) — если к этому
моменту `DATABASE_URL`/`REDIS_URL` уже указывают на тестовые БД, всё
приложение (включая `app.db.base.engine` и Redis-клиент в
`app.core.redis_client`) прозрачно работает с тестовой инфраструктурой без
единой правки в `app/` и без `dependency_overrides` в FastAPI.

Стратегия изоляции тестов: НЕ используется SAVEPOINT-обёртка вокруг
транзакций (классический паттерн "join a session into an external
transaction") — в этом проекте многие сервисы вызывают `session.commit()`
явно и неоднократно за один HTTP-запрос, что усложняет и делает более
хрупким SAVEPOINT-подход в async-версии SQLAlchemy. Вместо этого: реальная
отдельная БД (`moda_test`), схема создаётся РЕАЛЬНЫМИ Alembic-миграциями
(не `Base.metadata.create_all()` — так тестируется в том числе корректность
самих миграций), и `TRUNCATE ... CASCADE` всех бизнес-таблиц перед каждым
тестом. Дороже по времени, чем SAVEPOINT, но кардинально проще и надёжнее.
"""

from __future__ import annotations

import os

os.environ["ENVIRONMENT"] = "local"
os.environ["DEBUG"] = "true"
os.environ["DATABASE_URL"] = "postgresql+asyncpg://moda:moda@localhost:5432/moda_test"
os.environ["REDIS_URL"] = "redis://localhost:6379/15"
os.environ["JWT_SECRET_KEY"] = "test-suite-secret-key-at-least-32-bytes-long-1234567890"
os.environ["JWT_ALGORITHM"] = "HS256"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "15"
os.environ["REFRESH_TOKEN_EXPIRE_DAYS"] = "30"
os.environ["CORS_ORIGINS"] = "http://localhost:3000"
os.environ["POSTGRES_USER"] = "moda"
os.environ["POSTGRES_PASSWORD"] = "moda"
os.environ["POSTGRES_DB"] = "moda_test"
os.environ["MEDIA_ROOT"] = "/tmp/moda_test_media"
os.environ["MEDIA_BASE_URL"] = "http://testserver/media"

import contextlib  # noqa: E402
import subprocess  # noqa: E402
import sys  # noqa: E402
import uuid  # noqa: E402
from collections.abc import AsyncGenerator, AsyncIterator  # noqa: E402

import httpx  # noqa: E402
import pytest  # noqa: E402
import pytest_asyncio  # noqa: E402
import redis.asyncio as redis_lib  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.redis_client import get_redis_client  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.base import AsyncSessionLocal, engine, replica_engine  # noqa: E402
from app.db.default_holidays import DEFAULT_HOLIDAYS  # noqa: E402
from app.db.models.employee import Employee, EmployeeCredential  # noqa: E402
from app.db.models.holiday import Holiday as HolidayORM  # noqa: E402
from app.domain.entities.employee import ROLE_DEFAULT_PERMISSIONS  # noqa: E402
from app.domain.enums import Permission, RoleName  # noqa: E402
from app.main import app  # noqa: E402

_TABLES_TO_TRUNCATE = [
    # ВАЖНО: при добавлении новой ORM-модели/таблицы в app/db/models/ —
    # добавьте её и сюда, иначе данные из неё будут "протекать" между
    # тестами. customers/discounts включены заранее (таблицы существуют
    # с Фазы B), даже если ни один текущий тест их ещё не заполняет.
    "sales_records",
    "coupons",
    "discounts",
    "holidays",
    "order_items",
    "orders",
    "favorites",
    "reviews",
    "activity_logs",
    "product_image_alt_translations",
    "product_images",
    "product_seo_translations",
    "product_translations",
    "product_variants",
    "products",
    "category_seo_translations",
    "category_translations",
    "categories",
    "store_translations",
    "stores",
    "employee_credentials",
    "employees",
    "customers",
]


@pytest.fixture(scope="session", autouse=True)
def _apply_migrations() -> None:
    """Запускает реальные Alembic-миграции против тестовой БД один раз за сессию."""
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        check=True,
        env={**os.environ},
        cwd=os.path.dirname(os.path.dirname(__file__)),
    )


@pytest_asyncio.fixture
async def default_holidays(_clean_state: None) -> dict[str, str]:
    """
    25.10.2026: праздники теперь нельзя создать через API (набор фиксирован,
    их создаёт миграция), а `_clean_state` выше TRUNCATE-ит таблицу `holidays`
    перед каждым тестом. Фикстура возвращает стандартные 9 на место — ровно те,
    что создаёт миграция — и отдаёт `{key: id}`.
    """
    ids: dict[str, str] = {}
    async with AsyncSessionLocal() as session:
        for key, name, sm, sd, em, ed in DEFAULT_HOLIDAYS:
            row = HolidayORM(
                key=key,
                name=name,
                start_month=sm,
                start_day=sd,
                end_month=em,
                end_day=ed,
                is_active=True,
            )
            session.add(row)
            await session.flush()
            ids[key] = str(row.id)
        await session.commit()
    return ids


@pytest_asyncio.fixture(autouse=True)
async def _clean_state() -> AsyncGenerator[None, None]:
    """Очищает все бизнес-таблицы и Redis перед КАЖДЫМ тестом."""
    async with engine.begin() as conn:
        await conn.execute(text(f"TRUNCATE {', '.join(_TABLES_TO_TRUNCATE)} CASCADE"))
        # 2026-08-11 (Phase C): holidays теперь тоже в _TABLES_TO_TRUNCATE, а
        # у site_theme_settings.holiday_override — FK на holidays.id.
        # TRUNCATE ... CASCADE в Postgres, в отличие от обычного DELETE, НЕ
        # уважает ON DELETE SET NULL — вместо этого каскадно труncate'ит
        # саму site_theme_settings целиком (проверено эмпирически: строка
        # реально исчезает). Поэтому синглтон не обновляем UPDATE'ом (строки
        # может не быть), а гарантированно восстанавливаем через
        # INSERT ... ON CONFLICT — работает и если строка выжила, и если нет.
        await conn.execute(
            text(
                "INSERT INTO site_theme_settings (id, season_override, holiday_override) "
                "VALUES ('00000000-0000-0000-0000-000000000001', NULL, NULL) "
                "ON CONFLICT (id) DO UPDATE SET season_override = NULL, holiday_override = NULL"
            )
        )

    redis_client = redis_lib.from_url(settings.REDIS_URL, decode_responses=True)
    await redis_client.flushdb()
    await redis_client.aclose()

    yield

    # КРИТИЧНО для async-тестов: pytest-asyncio по умолчанию даёт каждой
    # тестовой функции свой event loop. Пул соединений `engine` — модульный
    # синглтон (тот же, что использует всё приложение в проде) и без явного
    # `dispose()` между тестами держит asyncpg-соединения, привязанные к
    # ПРЕДЫДУЩЕМУ (уже закрытому) loop'у — следующий тест на новом loop'е
    # получил бы `RuntimeError: ... attached to a different loop`.
    await engine.dispose()
    # Волна 3, п.C.2 техаудита: `replica_engine` (app/db/base.py) — такой же
    # модульный синглтон-движок для read-only путей каталога — та же причина,
    # та же необходимость dispose() между тестами.
    await replica_engine.dispose()

    # Та же причина для Redis-клиента приложения (тоже `@lru_cache`-синглтон,
    # app/core/redis_client.py) — закрываем и сбрасываем кэш, чтобы следующий
    # тест создал свежее соединение на своём (новом) event loop.
    with contextlib.suppress(Exception):
        await get_redis_client().aclose()
    get_redis_client.cache_clear()


@pytest_asyncio.fixture
async def client() -> AsyncIterator[httpx.AsyncClient]:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as c:
        yield c


async def create_employee(
    *,
    full_name: str,
    login: str,
    password: str,
    role: RoleName,
    permissions: list[Permission] | None = None,
    is_active: bool = True,
) -> uuid.UUID:
    resolved_permissions = (
        [p.value for p in permissions]
        if permissions is not None
        else [p.value for p in ROLE_DEFAULT_PERMISSIONS.get(role, [])]
    )
    async with AsyncSessionLocal() as session:
        employee = Employee(
            full_name=full_name,
            login=login,
            role=role,
            store_id=None,
            phone=None,
            permissions=resolved_permissions,
            is_active=is_active,
        )
        session.add(employee)
        await session.flush()
        session.add(
            EmployeeCredential(employee_id=employee.id, password_hash=hash_password(password))
        )
        await session.commit()
        return employee.id


@pytest_asyncio.fixture
async def make_employee():  # type: ignore[no-untyped-def]
    """Фабрика: создаёт сотрудника с указанной ролью, возвращает его id."""
    return create_employee


async def login_as(client: httpx.AsyncClient, login: str, password: str) -> dict[str, str]:
    r = await client.post("/api/v1/auth/login", json={"login": login, "password": password})
    r.raise_for_status()
    return {"Authorization": f"Bearer {r.json()['tokens']['accessToken']}"}


async def owner_login_as(client: httpx.AsyncClient, login: str, password: str) -> dict[str, str]:
    r = await client.post("/api/v1/auth/owner-login", json={"login": login, "password": password})
    r.raise_for_status()
    return {"Authorization": f"Bearer {r.json()['tokens']['accessToken']}"}


@pytest_asyncio.fixture
async def owner_auth(client: httpx.AsyncClient) -> dict[str, str]:
    """Готовый владелец + заголовок Authorization с его access-токеном."""
    await create_employee(
        full_name="Test Owner", login="test_owner", password="OwnerPass!23", role=RoleName.OWNER
    )
    return await owner_login_as(client, "test_owner", "OwnerPass!23")


@pytest_asyncio.fixture
async def admin_auth(client: httpx.AsyncClient) -> dict[str, str]:
    await create_employee(
        full_name="Test Admin",
        login="test_admin",
        password="AdminPass!23",
        role=RoleName.ADMINISTRATOR,
    )
    return await login_as(client, "test_admin", "AdminPass!23")


@pytest_asyncio.fixture
async def manager_auth(client: httpx.AsyncClient) -> dict[str, str]:
    await create_employee(
        full_name="Test Manager",
        login="test_manager",
        password="ManagerPass!23",
        role=RoleName.MANAGER,
    )
    return await login_as(client, "test_manager", "ManagerPass!23")


@pytest_asyncio.fixture
async def seller_auth(client: httpx.AsyncClient) -> dict[str, str]:
    await create_employee(
        full_name="Test Seller",
        login="test_seller",
        password="SellerPass!23",
        role=RoleName.SELLER,
    )
    return await login_as(client, "test_seller", "SellerPass!23")
