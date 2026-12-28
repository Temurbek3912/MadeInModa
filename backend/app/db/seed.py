"""
Seed-скрипт — заполнение БД начальными данными.

Запуск: `python -m app.db.seed` (см. флаги в `--help`).

## Владелец (всегда выполняется, идемпотентно)

Учётные данные владельца читаются ИСКЛЮЧИТЕЛЬНО из переменных окружения
(`OWNER_LOGIN`, `OWNER_PASSWORD`, `OWNER_FULL_NAME`) — никогда не
хардкодятся в коде. Это прямое продолжение комментария из
`LocalAuthRepository.ts`:

    ⚠️ TODO BACKEND: владелец захардкожен здесь только для демо-режима
    без сервера. После FastAPI ... владелец будет создан системным
    администратором напрямую в БД, а не лежать в коде.

Если `OWNER_PASSWORD` не задан, скрипт генерирует криптографически
случайный пароль и печатает его ОДИН РАЗ в stdout — стандартный паттерн
bootstrap для первого администратора (пароль нигде не сохраняется в
открытом виде, только его Argon2id-хеш в БД). Скрипт идемпотентен:
если сотрудник с ролью `owner` и указанным `login` уже существует,
создание пропускается — безопасно запускать повторно (например, в
CI/CD или entrypoint контейнера) без риска дублирования.

## Демо-данные (только по флагу `--with-demo-data`)

Магазины/категории/товары/сотрудники — зеркало `seedData.ts`
(SEED_STORES/SEED_CATEGORIES/SEED_PRODUCTS/SEED_EMPLOYEES/
SEED_EMPLOYEE_PASSWORDS) — те же названия, цены, бренды, структура
переводов. Пароли сотрудников (`admin123` и т.д.) — ТЕ ЖЕ демо-пароли,
что и на фронте, предназначены исключительно для локальной разработки/
демо-стендов. Флаг выключен по умолчанию: реальный прод-деплой не должен
получить фиктивный каталог автоматически. Идемпотентно: если категории
уже существуют, повторный запуск с этим флагом пропускает демо-блок
целиком (безопасно вызывать в общем entrypoint).

## Демо-данные для фич 22–24.08 (только по флагу `--with-feature-demo-data`)

Заказы в разных статусах + плановые скидки (на товар и на категорию) —
чтобы вручную проверить весь функционал, добавленный в сессии 22–24.08
(кнопка «Отметить отправленным», алерт «доставлено без оплаты», скидки
на категорию), не создавая тестовые сценарии руками через UI с нуля.
Требует, чтобы `--with-demo-data` уже был запущен (нужны существующие
товары/категории, за которые можно зацепиться).

Все заказы этого блока промаркированы префиксом `ДЕМО:` в `comment` —
искать по нему. Убрать всё одной командой:
`python -m app.db.cleanup_demo` (soft-delete, тот же механизм, что и
everywhere в проекте — не трогает товары/категории/сотрудников).
**Важно: заказы в этом проекте нельзя удалить через обычный admin UI
вообще (ни один заказ, не только демо) — в системе принципиально нет
DELETE-эндпоинта для заказов, это стандартная практика для e-commerce
(аудиторский след). `cleanup_demo.py` — единственный способ их убрать.**
"""

from __future__ import annotations

import argparse
import asyncio
import os
import secrets
from datetime import UTC, datetime, timedelta
from typing import cast

from sqlalchemy import func, select

from app.core.security import hash_password
from app.db.base import AsyncSessionLocal
from app.db.models.category import Category, CategorySeoTranslation, CategoryTranslation
from app.db.models.discount import Discount
from app.db.models.employee import Employee, EmployeeCredential
from app.db.models.order import Order, OrderItem
from app.db.models.product import (
    Product,
    ProductImage,
    ProductImageAltTranslation,
    ProductSeoTranslation,
    ProductTranslation,
    ProductVariant,
)
from app.db.models.store import Store, StoreTranslation
from app.db.seed_data import DEMO_CATEGORIES as _DEMO_CATEGORIES
from app.db.seed_data import DEMO_PRODUCTS as _DEMO_PRODUCTS
from app.db.seed_data import demo_image_urls as _demo_image_urls
from app.domain.enums import (
    DiscountType,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ProductStatus,
    RoleName,
    Season,
    VariantAvailability,
)

DEMO_MARKER = "ДЕМО:"  # искать этот префикс в Order.comment — см. cleanup_demo.py

# ---------------------------------------------------------------------------
# Владелец
# ---------------------------------------------------------------------------


async def seed_owner() -> None:
    login = os.environ.get("OWNER_LOGIN", "owner")
    full_name = os.environ.get("OWNER_FULL_NAME", "Owner")
    env_password = os.environ.get("OWNER_PASSWORD")

    generated = env_password is None
    password: str = env_password if env_password is not None else secrets.token_urlsafe(18)

    async with AsyncSessionLocal() as session:
        existing = await session.execute(
            select(Employee.id).where(Employee.login == login, Employee.role == RoleName.OWNER)
        )
        if existing.scalar_one_or_none() is not None:
            print(f"[seed] Владелец с логином '{login}' уже существует — пропуск.")
            return

        owner = Employee(
            full_name=full_name,
            login=login,
            role=RoleName.OWNER,
            store_id=None,
            phone=None,
            permissions=[],
            is_active=True,
        )
        session.add(owner)
        await session.flush()
        session.add(EmployeeCredential(employee_id=owner.id, password_hash=hash_password(password)))
        await session.commit()

    print(f"[seed] Владелец создан: login='{login}'")
    if generated:
        print(
            "[seed] OWNER_PASSWORD не был задан — сгенерирован случайный пароль.\n"
            f"[seed] ЗАПИШИТЕ ЕГО СЕЙЧАС, ПОВТОРНО ОН НЕ ПОКАЖЕТСЯ:\n"
            f"[seed]   {password}"
        )


# ---------------------------------------------------------------------------
# Демо-данные — зеркало seedData.ts
# ---------------------------------------------------------------------------

_DEMO_STORES: list[dict[str, object]] = [
    {
        "lat": 40.3868,
        "lng": 71.7840,
        "phone": "+998 91 681 55 50",
        "contact_person": "Нишонов Отабек",
        "translations": {
            "ru": (
                "Магазин ЦУМ",
                "ул. Мустакиллик 13, Старый ЦУМ, 2 этаж, магазин 20",
                "г. Фергана",
                "Пн–Вс: 10:00 – 20:00",
            ),
            "uz": (
                "TsUM do'koni",
                "Mustaqillik ko'chasi 13, Eski TsUM, 2-qavat, 20-do'kon",
                "Farg'ona sh.",
                "Du–Ya: 10:00 – 20:00",
            ),
            "en": (
                "TsUM Store",
                "Mustaqillik St. 13, Old TsUM, 2nd floor, shop 20",
                "Fergana",
                "Mon–Sun: 10:00 AM – 8:00 PM",
            ),
        },
    },
    {
        "lat": 40.3820,
        "lng": 71.7783,
        "phone": "+998 91 671 55 50",
        "contact_person": "Нишонова Хилолахон",
        "translations": {
            "ru": (
                "Магазин Т.Центр",
                "ТЦ «Т.Центр», 1 этаж",
                "г. Фергана",
                "Пн–Вс: 10:00 – 20:00",
            ),
            "uz": (
                "T.Center do'koni",
                "«T.Center» savdo markazi, 1-qavat",
                "Farg'ona sh.",
                "Du–Ya: 10:00 – 20:00",
            ),
            "en": (
                "T.Center Store",
                "T.Center Mall, 1st floor",
                "Fergana",
                "Mon–Sun: 10:00 AM – 8:00 PM",
            ),
        },
    },
]

_DEMO_EMPLOYEES = [
    (
        "Дилноза Каримова",
        "dilnoza.admin",
        "admin123",
        RoleName.ADMINISTRATOR,
        0,
        "+998 91 234 56 78",
        [
            "products.view",
            "products.manage",
            "categories.manage",
            "orders.view",
            "orders.manage",
            "sales.record",
            "employees.view",
            "news.manage",
            "analytics.view",
        ],
        True,
    ),
    (
        "Шахзода Рахимова",
        "shahzoda.m1",
        "manager123",
        RoleName.MANAGER,
        0,
        "+998 90 111 22 33",
        ["products.view", "products.manage", "orders.view", "sales.record", "analytics.view"],
        True,
    ),
    (
        "Озода Турсунова",
        "ozoda.seller1",
        "seller123",
        RoleName.SELLER,
        0,
        "+998 93 445 56 67",
        ["products.view", "sales.record"],
        True,
    ),
    (
        "Малика Эргашева",
        "malika.seller2",
        "seller123",
        RoleName.SELLER,
        1,
        "+998 94 778 89 90",
        ["products.view", "sales.record"],
        True,
    ),
    (
        "Нодира Абдуллаева",
        "nodira.seller3",
        "seller123",
        RoleName.SELLER,
        1,
        "+998 97 112 23 34",
        ["products.view", "sales.record"],
        False,  # неактивна — как и на фронте (SEED_EMPLOYEES[4].isActive === false)
    ),
]


def _make_variants(base_price: int, compare_at: int | None) -> list[ProductVariant]:
    """1:1 порт `makeVariants()` из seedData.ts."""
    sizes = ["S", "M", "L"]
    colors = [("Чёрный", "#1A1A1A"), ("Бежевый", "#D4B896")]
    stock_cycle = [0, 3, 5, 8]
    variants = []
    i = 0
    for color_name, color_hex in colors:
        for size in sizes:
            i += 1
            stock = stock_cycle[i % 4]
            availability = (
                VariantAvailability.OUT_OF_STOCK
                if stock == 0
                else VariantAvailability.LOW_STOCK if stock <= 3 else VariantAvailability.IN_STOCK
            )
            variants.append(
                ProductVariant(
                    size=size,
                    color_name=color_name,
                    color_hex=color_hex,
                    sku=f"SEED-{size}-{color_name[:2].upper()}-{i}-{secrets.token_hex(3).upper()}",
                    price=base_price,
                    compare_at_price=compare_at,
                    stock=stock,
                    availability=availability,
                    is_active=True,
                )
            )
    return variants


async def seed_demo_data() -> None:
    async with AsyncSessionLocal() as session:
        existing = await session.execute(select(func.count(Category.id)))
        if existing.scalar_one() > 0:
            print("[seed] Категории уже существуют — демо-данные пропущены.")
            return

        # --- Магазины ---
        store_by_index: list[Store] = []
        for s in _DEMO_STORES:
            store = Store(
                lat=s["lat"],
                lng=s["lng"],
                phone=s["phone"],
                contact_person=s["contact_person"],
            )
            translations = cast("dict[str, tuple[str, str, str, str]]", s["translations"])
            store.translations = [
                StoreTranslation(locale=locale, name=name, address=address, city=city, hours=hours)
                for locale, (name, address, city, hours) in translations.items()
            ]
            session.add(store)
            store_by_index.append(store)
        await session.flush()
        print(f"[seed] Создано магазинов: {len(store_by_index)}")

        # --- Категории ---
        category_by_slug: dict[str, Category] = {}
        for (
            slug,
            emoji,
            color_from,
            color_to,
            order,
            name_ru,
            name_uz,
            name_en,
        ) in _DEMO_CATEGORIES:
            category = Category(
                slug=slug, emoji=emoji, color_from=color_from, color_to=color_to, order=order
            )
            category.translations = [
                CategoryTranslation(locale="ru", name=name_ru),
                CategoryTranslation(locale="uz", name=name_uz),
                CategoryTranslation(locale="en", name=name_en),
            ]
            category.seo = [
                CategorySeoTranslation(
                    locale="ru",
                    meta_title=f"{name_ru} — Made in Moda",
                    meta_description=f"{name_ru} в Фергане",
                )
            ]
            session.add(category)
            category_by_slug[slug] = category
        await session.flush()
        print(f"[seed] Создано категорий: {len(category_by_slug)}")

        # --- Товары ---
        product_count = 0
        for (
            slug,
            name_ru,
            brand,
            price,
            compare_at,
            category_slug,
            is_new,
            is_trending,
            is_featured,
        ) in _DEMO_PRODUCTS:
            product = Product(
                slug=slug,
                category_id=category_by_slug[category_slug].id,
                brand=brand,
                base_price=price,
                status=ProductStatus.ACTIVE,
                is_new=is_new,
                is_trending=is_trending,
                is_featured=is_featured,
                season=Season.ALL,
                tags=[brand.lower()],
            )
            product.translations = [
                ProductTranslation(
                    locale="ru",
                    name=name_ru,
                    description="Стильная и элегантная модель из высококачественных материалов.",
                ),
                ProductTranslation(
                    locale="uz",
                    name=name_ru,
                    description="Yuqori sifatli materiallardan tayyorlangan zamonaviy model.",
                ),
                ProductTranslation(
                    locale="en",
                    name=name_ru,
                    description="A stylish and elegant model crafted from high-quality materials.",
                ),
            ]
            product.seo = [
                ProductSeoTranslation(
                    locale="ru",
                    meta_title=f"{name_ru} — Made in Moda",
                    meta_description=f"Купить {name_ru} от {brand} в Фергане",
                )
            ]
            product.images = [
                ProductImage(
                    url=url,
                    order=idx,
                    is_primary=idx == 0,
                    alt_translations=[ProductImageAltTranslation(locale="ru", alt=name_ru)],
                )
                for idx, url in enumerate(_demo_image_urls(slug))
            ]
            product.variants = _make_variants(price, compare_at)
            session.add(product)
            product_count += 1
        await session.flush()
        print(f"[seed] Создано товаров: {product_count}")

        # --- Сотрудники ---
        employee_count = 0
        for (
            full_name,
            login,
            plain_password,
            role,
            store_idx,
            phone,
            permissions,
            is_active,
        ) in _DEMO_EMPLOYEES:
            employee = Employee(
                full_name=full_name,
                login=login,
                role=role,
                store_id=store_by_index[store_idx].id,
                phone=phone,
                permissions=permissions,
                is_active=is_active,
            )
            session.add(employee)
            await session.flush()
            session.add(
                EmployeeCredential(
                    employee_id=employee.id, password_hash=hash_password(plain_password)
                )
            )
            employee_count += 1
        await session.flush()
        print(f"[seed] Создано сотрудников: {employee_count}")

        await session.commit()

    print(
        "[seed] Демо-данные готовы. Пароли сотрудников — те же, что и в seedData.ts фронтенда "
        "(admin123/manager123/seller123) — ТОЛЬКО для локальной разработки, не для прода."
    )


async def seed_feature_demo_data() -> None:
    """
    22-24.08.2026: заказы в разных статусах + скидки (товар/категория) —
    чтобы вручную пройти MANUAL-TESTING-GUIDE.md, не создавая сценарии
    руками. Требует уже существующих товаров/категорий (--with-demo-data).
    """
    async with AsyncSessionLocal() as session:
        existing = await session.execute(
            select(func.count(Order.id)).where(Order.comment.like(f"{DEMO_MARKER}%"))
        )
        if existing.scalar_one() > 0:
            print("[seed] Демо-заказы уже существуют — блок пропущен.")
            return

        products = (
            (
                await session.execute(
                    select(Product).where(Product.deleted_at.is_(None)).order_by(Product.slug)
                )
            )
            .scalars()
            .all()
        )
        if len(products) < 2:
            print(
                "[seed] Товаров меньше двух — сначала запустите --with-demo-data. "
                "Демо-заказы/скидки пропущены."
            )
            return

        # У каждого товара из _make_variants есть variants[1] со stock=3
        # (граница low_stock) и variants[0] со stock=0 (out_of_stock) —
        # переиспользуем их для заказов, а не гадаем заново.
        product_a, product_b = products[0], products[1]

        def _variant_with_stock(product: Product, min_stock: int) -> ProductVariant:
            return next(v for v in product.variants if v.stock >= min_stock)

        now = datetime.now(UTC)

        def _order_item(product: Product, variant: ProductVariant, qty: int = 1) -> OrderItem:
            name = next(t.name for t in product.translations if t.locale == "ru")
            return OrderItem(
                product_id=product.id,
                variant_id=variant.id,
                product_name_snapshot=name,
                size=variant.size,
                color_name=variant.color_name,
                quantity=qty,
                unit_price=variant.price,
            )

        async def _next_order_number() -> str:
            # Та же последовательность БД, что и у реальных заказов
            # (order_repository.py::_next_order_number) — чтобы номера не
            # пересекались и выглядели правдоподобно для тестирования
            # «отследить заказ по номеру».
            result = await session.execute(select(func.nextval("order_number_seq")))
            return f"#{result.scalar_one()}"

        va = _variant_with_stock(product_a, 4)
        vb = _variant_with_stock(product_b, 4)

        orders = [
            Order(
                order_number=await _next_order_number(),
                customer_name="Демо Покупатель А",
                customer_phone="+998900000101",
                status=OrderStatus.PENDING,
                total=va.price,
                comment=f"{DEMO_MARKER} свежий заказ — проверить общий флоу статусов",
                payment_method=PaymentMethod.CASH_ON_DELIVERY,
                payment_status=PaymentStatus.UNPAID,
                items=[_order_item(product_a, va)],
            ),
            Order(
                order_number=await _next_order_number(),
                customer_name="Демо Покупатель Б",
                customer_phone="+998900000102",
                status=OrderStatus.CONFIRMED,
                total=vb.price,
                comment=f"{DEMO_MARKER} оплачен, не отправлен — проверить кнопку "
                "«Отметить отправленным» в панели деталей заказа",
                payment_method=PaymentMethod.CASH_ON_DELIVERY,
                payment_status=PaymentStatus.PAID,
                items=[_order_item(product_b, vb)],
            ),
            Order(
                order_number=await _next_order_number(),
                customer_name="Демо Покупатель В",
                customer_phone="+998900000103",
                status=OrderStatus.READY,
                total=va.price,
                comment=f"{DEMO_MARKER} НЕ оплачен — переведите в «Доставлен» вручную в "
                "админке и понаблюдайте за алертом «доставлено без оплаты» "
                "(нужен реальный STAFF_TELEGRAM_BOT_TOKEN, см. MANUAL-TESTING-GUIDE.md)",
                payment_method=PaymentMethod.CASH_ON_DELIVERY,
                payment_status=PaymentStatus.UNPAID,
                items=[_order_item(product_a, va, qty=2)],
            ),
            Order(
                order_number=await _next_order_number(),
                customer_name="Демо Покупатель Г",
                customer_phone="+998900000104",
                status=OrderStatus.DELIVERED,
                total=vb.price,
                comment=f"{DEMO_MARKER} полностью завершённый заказ — для общего "
                "визуального обзора финального состояния",
                payment_method=PaymentMethod.CASH_ON_DELIVERY,
                payment_status=PaymentStatus.PAID,
                dispatched_at=now - timedelta(days=1),
                items=[_order_item(product_b, vb)],
            ),
            Order(
                order_number=await _next_order_number(),
                customer_name="Демо Покупатель Д",
                customer_phone="+998900000105",
                status=OrderStatus.CANCELLED,
                total=va.price,
                comment=f"{DEMO_MARKER} отменённый заказ — для проверки отображения этого статуса",
                payment_method=PaymentMethod.CASH_ON_DELIVERY,
                payment_status=PaymentStatus.UNPAID,
                items=[_order_item(product_a, va)],
            ),
        ]
        for order in orders:
            session.add(order)
        await session.flush()
        print(f"[seed] Создано демо-заказов: {len(orders)}")

        # --- Скидки: на товар и на категорию ---
        # applied_at=None намеренно — пусть их применит настоящий механизм
        # реконсиляции (GET /discounts или фоновый цикл), а не seed —
        # так проверяется реальный код, а не имитация его результата.
        # Намеренно НА ТЕ ЖЕ товары, что и в демо-заказах выше (product_a/b),
        # а не на третий, отдельный товар — иначе cleanup_demo.py (который
        # ищет скидки по product_id из позиций демо-заказов) их не найдёт.
        discounts = [
            Discount(
                product_id=product_a.id,
                category_id=None,
                type=DiscountType.PERCENTAGE,
                value=25,
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=30),
                is_active=True,
                applied_at=None,
            ),
            Discount(
                product_id=None,
                category_id=product_b.category_id,
                type=DiscountType.PERCENTAGE,
                value=15,
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=30),
                is_active=True,
                applied_at=None,
            ),
        ]
        for discount in discounts:
            session.add(discount)
        await session.commit()
        print(
            f"[seed] Создано демо-скидок: {len(discounts)} (1 на товар, 1 на категорию — "
            "применятся автоматически при следующем заходе в раздел «Скидки» в админке "
            "или в течение нескольких минут фоновым циклом)."
        )

    print(
        "[seed] Демо-данные для фич 22-24.08 готовы. Полный чек-лист — "
        "docs/MANUAL-TESTING-GUIDE.md. Убрать всё разом: python -m app.db.cleanup_demo"
    )


# ---------------------------------------------------------------------------
# Точка входа
# ---------------------------------------------------------------------------


async def run(*, with_demo_data: bool, with_feature_demo_data: bool) -> None:
    await seed_owner()
    if with_demo_data:
        await seed_demo_data()
    if with_feature_demo_data:
        await seed_feature_demo_data()


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed-скрипт Made in Moda backend")
    parser.add_argument(
        "--with-demo-data",
        action="store_true",
        help="Дополнительно заполнить магазины/категории/товары/сотрудников демо-данными "
        "(зеркало seedData.ts). НЕ используйте на реальном проде.",
    )
    parser.add_argument(
        "--with-feature-demo-data",
        action="store_true",
        help="22-24.08.2026: заказы в разных статусах + скидки на товар/категорию, для "
        "ручного тестирования по docs/MANUAL-TESTING-GUIDE.md. Требует --with-demo-data "
        "(в этом же вызове или ранее). НЕ используйте на реальном проде — см. "
        "python -m app.db.cleanup_demo для отката.",
    )
    args = parser.parse_args()
    asyncio.run(
        run(
            with_demo_data=args.with_demo_data,
            with_feature_demo_data=args.with_feature_demo_data,
        )
    )


if __name__ == "__main__":
    main()
