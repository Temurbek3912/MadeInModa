"""
Удаление демо-данных, созданных `python -m app.db.seed --with-feature-demo-data`
(заказы 22-24.08 + скидки на товар/категорию).

Запуск: `python -m app.db.cleanup_demo` (сначала выводит, что нашёл и
удалит, спрашивает подтверждение — `--yes` чтобы пропустить вопрос,
например в автоматизации).

Почему отдельный скрипт, а не кнопка в админке: заказы в этом проекте
принципиально нельзя удалить через API — ни один, не только демо (нет
DELETE-эндпоинта для заказов вообще, см. app/api/v1/routers/orders.py —
это стандартная практика для e-commerce, не пропуск). Товары/категории/
скидки технически можно удалить и через обычную админку тоже — этот
скрипт просто делает это одной командой сразу для всего демо-блока,
включая заказы, которые иначе пришлось бы чистить вручную через БД.

Использует soft-delete (`deleted_at = now()`) — тот же механизм, что и
everywhere в проекте (см. app/db/mixins.py::SoftDeleteMixin), не сырой
DELETE FROM. Записи перестают быть видны через API/админку, но остаются
в БД физически (для честности — если что-то пошло не так, восстановимо
прямым UPDATE deleted_at = NULL, а не безвозвратно потеряно).

НЕ трогает: товары/категории/сотрудников/магазины, созданные
`--with-demo-data` — только заказы и скидки из `--with-feature-demo-data`.
Если нужно убрать вообще всё демо (включая каталог) — это отдельная
операция, делать её этим скриптом было бы неожиданно и опасно
(товары могут быть уже связаны с реальными заказами клиентов к тому
моменту, когда владелец решит "почистить демо").
"""

from __future__ import annotations

import argparse
import asyncio
import uuid
from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import or_, select

from app.db.base import AsyncSessionLocal
from app.db.models.discount import Discount
from app.db.models.order import Order
from app.db.models.product import Product
from app.db.seed import DEMO_MARKER


async def run(*, skip_confirmation: bool) -> None:
    async with AsyncSessionLocal() as session:
        orders = (
            (
                await session.execute(
                    select(Order).where(
                        Order.comment.like(f"{DEMO_MARKER}%"), Order.deleted_at.is_(None)
                    )
                )
            )
            .scalars()
            .all()
        )
        # Скидки не промаркированы (в модели Discount нет поля-заметки) —
        # находим по тем же товарам/категориям, что затрагивал
        # seed_feature_demo_data: товарная скидка — на product_a (первый
        # товар из демо-заказов), категорийная — на категорию product_b.
        # Если вы создавали свои настоящие скидки НА ТЕ ЖЕ товары/категории
        # уже после запуска демо-скидок — они тоже попадут под удаление
        # здесь. Проверьте список ниже перед подтверждением, если сомневаетесь.
        product_ids_from_demo_orders: set[uuid.UUID] = set()
        for o in orders:
            for item in o.items:
                product_ids_from_demo_orders.add(item.product_id)

        category_ids_from_demo_orders: set[uuid.UUID] = set()
        if product_ids_from_demo_orders:
            products = (
                (
                    await session.execute(
                        select(Product).where(Product.id.in_(product_ids_from_demo_orders))
                    )
                )
                .scalars()
                .all()
            )
            category_ids_from_demo_orders = {p.category_id for p in products}

        discounts: Sequence[Discount] = []
        if product_ids_from_demo_orders or category_ids_from_demo_orders:
            conditions = []
            if product_ids_from_demo_orders:
                conditions.append(Discount.product_id.in_(product_ids_from_demo_orders))
            if category_ids_from_demo_orders:
                conditions.append(Discount.category_id.in_(category_ids_from_demo_orders))
            discounts = (
                (
                    await session.execute(
                        select(Discount).where(Discount.deleted_at.is_(None), or_(*conditions))
                    )
                )
                .scalars()
                .all()
            )

        if not orders and not discounts:
            print("[cleanup] Демо-данных (заказы/скидки) не найдено — нечего убирать.")
            return

        print(f"[cleanup] Найдено демо-заказов: {len(orders)}")
        for o in orders:
            print(f"  - {o.order_number} ({o.status.value}, {(o.comment or '')[:60]}...)")
        print(
            "[cleanup] Найдено связанных скидок (по товару/категории демо-заказов): "
            f"{len(discounts)}"
        )
        for d in discounts:
            target = f"товар {d.product_id}" if d.product_id else f"категория {d.category_id}"
            print(f"  - discount {d.id} ({d.type.value} {d.value}, {target})")

        if not skip_confirmation:
            answer = input("\n[cleanup] Убрать всё это (soft-delete)? [y/N]: ").strip().lower()
            if answer != "y":
                print("[cleanup] Отменено.")
                return

        now = datetime.now(UTC)
        for o in orders:
            o.deleted_at = now
        for d in discounts:
            d.deleted_at = now
        await session.commit()
        print(
            f"[cleanup] Готово — помечено удалённым: {len(orders)} заказов, "
            f"{len(discounts)} скидок."
        )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Убрать демо-заказы/скидки, созданные --with-feature-demo-data"
    )
    parser.add_argument(
        "--yes", action="store_true", help="Не спрашивать подтверждение перед удалением"
    )
    args = parser.parse_args()
    asyncio.run(run(skip_confirmation=args.yes))


if __name__ == "__main__":
    main()
