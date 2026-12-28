"""
Реализация `IOrderRepository` на SQLAlchemy 2.0 (async).

Порт `LocalOrderRepository.ts` с несколькими отличиями, каждое
задокументировано по месту, где оно возникает:

1. **Резолвинг цены/названия на сервере** (не отклонение бизнес-логики, а
   прямое следствие решения из Фазы C — `OrderCreateInput.items` больше не
   принимает `unitPrice`/`productNameSnapshot` от клиента, см.
   `app/schemas/order.py`). Здесь эти поля читаются из актуального
   `ProductVariant`/`ProductTranslation` в БД, ОДНИМ батч-запросом на все
   позиции корзины (волна 2, п.2.7 техаудита от 2026-07-06) — было по
   отдельному `SELECT` на каждую позицию.

2. **Атомарная генерация `order_number`** через Postgres `SEQUENCE`
   (`order_number_seq`, миграция `0233023a61fc`) вместо
   `orders.length + 1` — версия на localStorage физически не могла
   столкнуться с гонкой (один вкладчик за раз), у нас параллельные
   запросы реальны.

3. **Проверка графа переходов статуса** (`ORDER_STATUS_FLOW`) — сознательное
   усиление. `LocalOrderRepository.updateStatus()` НЕ проверяет допустимость
   перехода вообще; на фронте это ограничение существует только как
   UI-подсказка (`OrderService.getNextPossibleStatuses()` определяет, какие
   кнопки показывать), реальный вызов репозитория принял бы любой статус.
   Для публичного REST API это дыра (запрос напрямую к API мог бы
   выставить любой статус в обход графа) — здесь `update_status()`
   поднимает `ConflictError`, если переход не входит в
   `ORDER_STATUS_FLOW[current]`.

4. **Проверка и атомарное списание остатка** (волна 1, п.1.2 техаудита).
   БЫЛО: `create()` вообще не проверял `variant.stock` — товар можно было
   заказать в любом количестве даже при `stock=0`. РЕШЕНИЕ (осознанное,
   зафиксировано здесь): остаток списывается в момент создания заказа
   (статус `pending`), а не при подтверждении — то же поведение, что и у
   офлайн-продаж (`SalesRecordService.record()`), оба канала продаж ведут
   себя единообразно. Атомарность — через условный
   `UPDATE ... WHERE stock >= quantity ... RETURNING stock`: под READ
   COMMITTED конкурентный `UPDATE` той же строки блокируется до коммита
   текущей транзакции и переоценивает `WHERE` уже по обновлённому значению,
   поэтому продажа сверх остатка при параллельных заказах физически
   невозможна (та же гарантия, что и в п.5 ниже для купонов).

5. **Применение купона к сумме заказа + атомарный счётчик использований**
   (волна 1, п.1.3 техаудита). БЫЛО: скидка не применялась к `total`
   вообще, `increment_usage()` нигде не вызывался, а сама его реализация
   была неатомарным `read → +1 → write`. СТАЛО: код купона (если передан)
   валидируется теми же доменными функциями, что и `DiscountService`
   (`is_coupon_valid`/`calculate_discount_amount`), скидка вычитается из
   `total`, а счётчик инкрементируется атомарно
   (`ICouponRepository.increment_usage_atomic`) В ТОЙ ЖЕ транзакции, что и
   списание остатка и создание заказа — единый `commit()` в конце. Лимит
   `max_uses_per_customer` проверяется по `customer_phone` (регистрация
   покупателей вне объёма текущей фазы — телефон единственный доступный
   идентификатор гостя между заказами).
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.core.error_messages import error_message
from app.core.exceptions import (
    ConflictError,
    CouponInvalidError,
    InsufficientStockError,
    NotFoundError,
    ValidationAppError,
)
from app.core.logging_config import logger
from app.db.models.order import Order as OrderORM
from app.db.models.order import OrderItem as OrderItemORM
from app.db.models.product import ProductTranslation, ProductVariant
from app.domain.entities.discount import calculate_discount_amount, is_coupon_valid
from app.domain.entities.order import ORDER_STATUS_FLOW, Order, OrderItem
from app.domain.enums import DEFAULT_LOCALE, Locale, OrderStatus, PaymentMethod, PaymentStatus
from app.repositories.interfaces.discount_repository import ICouponRepository
from app.repositories.sqlalchemy.product_helpers import compute_availability
from app.schemas.order import OrderCreateInput


def _order_orm_to_domain(orm: OrderORM) -> Order:
    return Order(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        order_number=orm.order_number,
        customer_id=orm.customer_id,
        customer_name=orm.customer_name,
        customer_phone=orm.customer_phone,
        customer_email=orm.customer_email,
        items=[
            OrderItem(
                id=item.id,
                product_id=item.product_id,
                variant_id=item.variant_id,
                product_name_snapshot=item.product_name_snapshot,
                size=item.size,
                color_name=item.color_name,
                quantity=item.quantity,
                unit_price=item.unit_price,
            )
            for item in orm.items
        ],
        status=OrderStatus(orm.status),
        total=orm.total,
        comment=orm.comment,
        delivery_city=orm.delivery_city,
        delivery_street=orm.delivery_street,
        delivery_building=orm.delivery_building,
        delivery_apartment=orm.delivery_apartment,
        delivery_landmark=orm.delivery_landmark,
        coupon_code=orm.coupon_code,
        discount_amount=orm.discount_amount,
        payment_method=PaymentMethod(orm.payment_method),
        payment_status=PaymentStatus(orm.payment_status),
        dispatched_at=orm.dispatched_at,
    )


class SQLAlchemyOrderRepository:
    """Реализует протокол `IOrderRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession, coupon_repository: ICouponRepository) -> None:
        self._session = session
        self._coupons = coupon_repository

    async def find_all(self) -> list[Order]:
        result = await self._session.execute(
            select(OrderORM)
            .where(OrderORM.deleted_at.is_(None))
            .order_by(OrderORM.created_at.desc())
        )
        return [_order_orm_to_domain(row) for row in result.scalars().unique().all()]

    async def find_by_id(self, id: uuid.UUID) -> Order | None:
        orm = await self._get_active_orm(id)
        return _order_orm_to_domain(orm) if orm else None

    async def find_by_order_number(self, order_number: str) -> Order | None:
        result = await self._session.execute(
            select(OrderORM).where(
                OrderORM.order_number == order_number, OrderORM.deleted_at.is_(None)
            )
        )
        orm = result.unique().scalar_one_or_none()
        return _order_orm_to_domain(orm) if orm else None

    async def find_by_customer_id(self, customer_id: uuid.UUID) -> list[Order]:
        result = await self._session.execute(
            select(OrderORM)
            .where(OrderORM.customer_id == customer_id, OrderORM.deleted_at.is_(None))
            .order_by(OrderORM.created_at.desc())
        )
        return [_order_orm_to_domain(orm) for orm in result.unique().scalars().all()]

    async def create(
        self,
        input: OrderCreateInput,
        *,
        locale: Locale = Locale.RU,
        customer_id: uuid.UUID | None = None,
    ) -> Order:
        if not input.items:
            raise ValidationAppError(error_message("empty_order", locale))

        # --- 1. Батч-резолвинг вариантов и названий (волна 2, п.2.7) --------
        variant_ids = [item.variant_id for item in input.items]
        variants_result = await self._session.execute(
            select(ProductVariant).where(ProductVariant.id.in_(variant_ids))
        )
        variants_by_id = {v.id: v for v in variants_result.scalars().all()}

        product_ids = {item.product_id for item in input.items}
        translations_result = await self._session.execute(
            select(ProductTranslation.product_id, ProductTranslation.name).where(
                ProductTranslation.product_id.in_(product_ids),
                ProductTranslation.locale == DEFAULT_LOCALE,
            )
        )
        names_by_product: dict[uuid.UUID, str] = {
            row[0]: row[1] for row in translations_result.all()
        }

        resolved_items: list[OrderItemORM] = []
        for item_input in input.items:
            variant = variants_by_id.get(item_input.variant_id)
            if variant is None or not variant.is_active:
                raise NotFoundError(
                    f"{error_message('variant_not_found', locale)} ({item_input.variant_id})"
                )
            if variant.product_id != item_input.product_id:
                raise ValidationAppError(error_message("variant_product_mismatch", locale))

            resolved_items.append(
                OrderItemORM(
                    product_id=item_input.product_id,
                    variant_id=item_input.variant_id,
                    product_name_snapshot=names_by_product.get(item_input.product_id, ""),
                    size=variant.size,
                    color_name=variant.color_name,
                    quantity=item_input.quantity,
                    unit_price=variant.price,
                )
            )

        subtotal = sum(item.unit_price * item.quantity for item in resolved_items)

        # --- 2. Купон: валидация + расчёт скидки (волна 1, п.1.3) -----------
        # Финальная проверка лимита происходит атомарно в шаге 4 — здесь мы
        # только вычисляем сумму скидки и отсекаем явно недействительные коды
        # до того, как тратить транзакцию на списание остатка.
        discount_amount = 0
        coupon_id: uuid.UUID | None = None
        if input.coupon_code:
            coupon = await self._coupons.find_by_code(input.coupon_code)
            if coupon is None or not is_coupon_valid(coupon, subtotal):
                raise CouponInvalidError(
                    error_message("coupon_invalid", locale, code=input.coupon_code)
                )
            if coupon.max_uses_per_customer is not None:
                per_customer_count = await self._count_customer_coupon_uses(
                    input.coupon_code, input.customer_phone
                )
                if per_customer_count >= coupon.max_uses_per_customer:
                    raise CouponInvalidError(
                        error_message("coupon_per_customer_limit", locale, code=input.coupon_code)
                    )
            discount_amount = calculate_discount_amount(coupon.type, coupon.value, subtotal)
            coupon_id = coupon.id

        total = max(subtotal - discount_amount, 0)

        # --- 3. Атомарное списание остатка (волна 1, п.1.2) -----------------
        # Один UPDATE на вариант; если позиций несколько с одним и тем же
        # вариантом, суммируем требуемое количество перед списанием, чтобы не
        # выполнять по нему два конкурирующих UPDATE в одной транзакции.
        required_qty_by_variant: dict[uuid.UUID, int] = {}
        for item_input in input.items:
            required_qty_by_variant[item_input.variant_id] = (
                required_qty_by_variant.get(item_input.variant_id, 0) + item_input.quantity
            )

        # Волна 3, п.A.1 техаудита от 2026-07-06: сортировка по variant_id —
        # БЕЗ неё порядок блокировок совпадает с порядком позиций в корзине
        # клиента. Два параллельных заказа с одной и той же парой вариантов,
        # но в РАЗНОМ порядке в своих корзинах, теоретически могли бы
        # заблокировать друг друга (A ждёт лок B держит, B ждёт лок A
        # держит) — Postgres обнаружил бы это как deadlock и оборвал бы один
        # из двух транзакций с ошибкой, которую клиент увидел бы как 500,
        # а не как ожидаемые 201/409. Единый порядок во ВСЕХ транзакциях
        # исключает эту цикличность в принципе, а не снижает её вероятность.
        for variant_id, required_qty in sorted(
            required_qty_by_variant.items(), key=lambda pair: str(pair[0])
        ):
            result = await self._session.execute(
                update(ProductVariant)
                .where(
                    ProductVariant.id == variant_id,
                    ProductVariant.stock >= required_qty,
                )
                .values(stock=ProductVariant.stock - required_qty)
                .returning(ProductVariant.stock)
            )
            new_stock = result.scalar_one_or_none()
            if new_stock is None:
                await self._session.rollback()
                logger.warning(
                    "order_rejected_insufficient_stock",
                    extra={"variant_id": str(variant_id), "requested_quantity": required_qty},
                )
                raise InsufficientStockError(
                    f"{error_message('insufficient_stock', locale, quantity=required_qty)} "
                    f"({variant_id})"
                )
            # `availability` — хранимая колонка (не вычисляется на лету при
            # чтении, см. mappers.py), поэтому синхронизируем её тем же
            # значением остатка, что вернул атомарный UPDATE выше — никакого
            # отдельного "прочитать снова" и связанной с этим гонки.
            await self._session.execute(
                update(ProductVariant)
                .where(ProductVariant.id == variant_id)
                .values(availability=compute_availability(new_stock))
            )

        # --- 4. Атомарный инкремент счётчика купона (волна 1, п.1.3) --------
        # Повторная (уже атомарная, а не read-modify-write) проверка лимита
        # прямо перед коммитом — закрывает окно гонки между шагом 2 и этим
        # моментом при параллельном использовании одного и того же купона.
        if coupon_id is not None:
            new_used_count = await self._coupons.increment_usage_atomic(coupon_id)
            if new_used_count is None:
                await self._session.rollback()
                raise CouponInvalidError(
                    error_message("coupon_exhausted", locale, code=input.coupon_code)
                )

        order_number = await self._next_order_number()
        orm = OrderORM(
            order_number=order_number,
            # 2026-07: None = гость, реальный id = вошедший (см. create() в интерфейсе).
            customer_id=customer_id,
            customer_name=input.customer_name,
            customer_phone=input.customer_phone,
            customer_email=input.customer_email,
            items=resolved_items,
            status=OrderStatus.PENDING,
            total=total,
            comment=input.comment,
            delivery_city=input.delivery_city,
            delivery_street=input.delivery_street,
            delivery_building=input.delivery_building,
            delivery_apartment=input.delivery_apartment,
            delivery_landmark=input.delivery_landmark,
            coupon_code=input.coupon_code,
            discount_amount=discount_amount,
            # Волна 1, п.1.5 — единственный поддерживаемый способ оплаты
            # сейчас (см. докстринг PaymentMethod), явно, а не "по умолчанию
            # колонки БД".
            payment_method=PaymentMethod.CASH_ON_DELIVERY,
            payment_status=PaymentStatus.UNPAID,
        )
        self._session.add(orm)
        await self._session.commit()

        # Волна 2, п.2.1 техаудита: критичное бизнес-событие — создание
        # заказа и связанное с ним списание остатка. Телефон/email
        # покупателя НЕ логируем (PII) — только то, что нужно для
        # диагностики (номер заказа, сумма, списанные варианты/количества).
        logger.info(
            "order_created",
            extra={
                "order_number": order_number,
                "total": total,
                "discount_amount": discount_amount,
                "coupon_code": input.coupon_code,
                "stock_adjustments": [
                    {"variant_id": str(vid), "quantity": qty}
                    for vid, qty in required_qty_by_variant.items()
                ],
            },
        )

        created = await self.find_by_id(orm.id)
        assert created is not None  # noqa: S101 — только что создали
        return created

    async def _count_customer_coupon_uses(self, coupon_code: str, customer_phone: str) -> int:
        """
        `max_uses_per_customer` — гостевой чекаут не имеет `customer_id`
        (регистрация покупателей вне объёма текущей фазы), поэтому
        идентификатором "того же покупателя" между заказами выступает номер
        телефона. Это осознанное ограничение, а не недосмотр: более строгая
        идентификация (аккаунт/OTP) — предмет отдельной фазы.
        """
        result = await self._session.execute(
            select(func.count())
            .select_from(OrderORM)
            .where(
                OrderORM.coupon_code == coupon_code,
                OrderORM.customer_phone == customer_phone,
                OrderORM.deleted_at.is_(None),
            )
        )
        return result.scalar_one()

    async def update_status(self, id: uuid.UUID, status: OrderStatus) -> Order:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise NotFoundError(f"Заказ {id} не найден")

        current_status = OrderStatus(orm.status)
        if status != current_status and status not in ORDER_STATUS_FLOW[current_status]:
            allowed = ", ".join(s.value for s in ORDER_STATUS_FLOW[current_status]) or "—"
            raise ConflictError(
                f"Недопустимый переход статуса: '{current_status.value}' -> '{status.value}'. "
                f"Разрешено: {allowed}"
            )

        orm.status = status
        await self._session.commit()

        updated = await self.find_by_id(id)
        assert updated is not None  # noqa: S101
        return updated

    async def mark_as_paid(self, id: uuid.UUID) -> Order:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise NotFoundError(f"Заказ {id} не найден")
        if PaymentStatus(orm.payment_status) == PaymentStatus.PAID:
            raise ConflictError(f"Заказ {id} уже отмечен как оплаченный")

        orm.payment_status = PaymentStatus.PAID
        await self._session.commit()

        updated = await self.find_by_id(id)
        assert updated is not None  # noqa: S101
        return updated

    async def mark_as_dispatched(self, id: uuid.UUID) -> Order:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise NotFoundError(f"Заказ {id} не найден")
        if orm.dispatched_at is not None:
            raise ConflictError(f"Заказ {id} уже отмечен как переданный в доставку")

        orm.dispatched_at = datetime.now(UTC)
        await self._session.commit()

        updated = await self.find_by_id(id)
        assert updated is not None  # noqa: S101
        return updated

    async def find_co_purchased_product_ids(
        self, product_id: uuid.UUID, *, min_orders: int = 2, limit: int = 4
    ) -> list[uuid.UUID]:
        # 2026-08-11: self-join order_items к самому себе через два алиаса —
        # "все остальные товары, лежавшие в одном заказе С этим товаром".
        oi_target = aliased(OrderItemORM)
        oi_other = aliased(OrderItemORM)
        co_order_count = func.count(func.distinct(oi_target.order_id))
        stmt = (
            select(oi_other.product_id, co_order_count.label("co_count"))
            .select_from(oi_target)
            .join(oi_other, oi_target.order_id == oi_other.order_id)
            .join(OrderORM, OrderORM.id == oi_target.order_id)
            .where(
                oi_target.product_id == product_id,
                oi_other.product_id != product_id,
                OrderORM.status != OrderStatus.CANCELLED,
                OrderORM.deleted_at.is_(None),
            )
            .group_by(oi_other.product_id)
            .having(co_order_count >= min_orders)
            .order_by(co_order_count.desc())
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return [row[0] for row in result.all()]

    async def _next_order_number(self) -> str:
        result = await self._session.execute(select(func.nextval("order_number_seq")))
        n = result.scalar_one()
        return f"#{n}"

    async def _get_active_orm(self, id: uuid.UUID) -> OrderORM | None:
        result = await self._session.execute(
            select(OrderORM).where(OrderORM.id == id, OrderORM.deleted_at.is_(None))
        )
        return result.unique().scalar_one_or_none()
