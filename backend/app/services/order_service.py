"""Зеркало `OrderService.ts`."""

from __future__ import annotations

import uuid

from app.core.queue import safe_enqueue
from app.domain.entities.order import ORDER_STATUS_FLOW, Order
from app.domain.entities.product import Product
from app.domain.enums import (
    WORSENING_STOCK_TRANSITIONS,
    ActivityAction,
    ActivityEntityType,
    Locale,
    OrderStatus,
    PaymentStatus,
)
from app.repositories.interfaces.customer_repository import ICustomerRepository
from app.repositories.interfaces.order_repository import IOrderRepository
from app.repositories.interfaces.product_repository import IProductRepository
from app.schemas.order import OrderCreateInput
from app.services.activity_log_service import ActivityLogService
from app.tasks.notifications import (
    send_delivered_unpaid_alert,
    send_low_stock_alert,
    send_order_confirmation,
    send_order_dispatched,
)


class OrderService:
    def __init__(
        self,
        order_repository: IOrderRepository,
        customer_repository: ICustomerRepository,
        product_repository: IProductRepository,
        activity_log: ActivityLogService,
    ) -> None:
        self._orders = order_repository
        self._customers = customer_repository
        # 23.08.2026, найдено при аудите — см. докстринг create() ниже и
        # WORSENING_STOCK_TRANSITIONS в app/domain/enums.py.
        self._products = product_repository
        self._activity_log = activity_log

    async def list_orders(self) -> list[Order]:
        return await self._orders.find_all()

    async def get_by_id(self, id: uuid.UUID) -> Order | None:
        return await self._orders.find_by_id(id)

    async def track(self, order_number: str, customer_phone: str) -> Order | None:
        """
        Волна 2, п.2.3 техаудита от 2026-07-06: гостевое отслеживание заказа
        без учётной записи — минимальная альтернатива полноценной регистрации
        покупателей (сознательно вне объёма текущей фазы, см. README).

        Требует СОВПАДЕНИЯ номера заказа И телефона — одного номера
        недостаточно (иначе последовательные `#1`, `#2`, ... позволили бы
        перебором просматривать чужие заказы). Несовпадение телефона
        трактуется так же, как "заказ не найден" (не "телефон неверный") —
        чтобы не подтверждать существование конкретного номера заказа тому,
        кто просто угадывает номера.
        """
        order = await self._orders.find_by_order_number(order_number)
        if order is None or order.customer_phone != customer_phone:
            return None
        return order

    async def list_for_customer(self, customer_id: uuid.UUID) -> list[Order]:
        """
        2026-07: реальная история заказов для вошедшего покупателя (см.
        GET /orders/my) — в отличие от track() выше, не требует ручного
        ввода номера заказа/телефона, потому что личность уже подтверждена
        токеном (см. CurrentCustomerDep). Только заказы, СОЗДАННЫЕ уже
        вошедшим (customer_id проставляется на create() из токена) — старые
        гостевые заказы того же человека до его первого входа НЕ появятся
        здесь автоматически (нет надёжного способа связать их постфактум
        без ложных совпадений по имени/телефону).
        """
        return await self._orders.find_by_customer_id(customer_id)

    async def create(
        self,
        input: OrderCreateInput,
        *,
        locale: Locale = Locale.RU,
        customer_id: uuid.UUID | None = None,
    ) -> Order:
        """
        Публичное действие покупателя (гостевой или вошедший чекаут) — не
        требует аутентификации (можно оформить заказ и без входа) и НЕ
        пишется в `ActivityLog` (журнал предназначен для действий
        сотрудников, требование 7: "кто из сотрудников изменил"; у заказа
        покупателя нет `employee_id` — это разные субъекты действия).

        `locale` (волна 2, п.2.5 техаудита) — только для локализации текста
        ошибок (нехватка остатка/невалидный купон), см.
        `app/core/error_messages.py`.

        `customer_id` (2026-07) — см. докстринг create() в
        IOrderRepository: только из верифицированного токена, роутер
        передаёт его сюда, сам сервис не проверяет подлинность (не его
        ответственность).
        """
        # 23.08.2026, найдено при аудите — см. докстринг ниже, после
        # self._orders.create(). "До" читается ЗАРАНЕЕ (а не
        # реконструируется арифметически из "после") — чтобы переиспользовать
        # уже готовое product.variants[].availability, посчитанное
        # репозиторием, вместо повторной реализации порога "мало на складе"
        # здесь (тот же принцип, что и в ProductService.adjust_variant_stock:
        # сервис сравнивает уже посчитанные enum-значения, не пересчитывает
        # их сам). Стоимость — одна лишняя пачка запросов на чекаут, не на
        # горячем пути (не хуже характера операции "оформить заказ").
        before_products: dict[uuid.UUID, Product] = {}
        for item in input.items:
            if item.product_id not in before_products:
                product = await self._products.find_by_id(item.product_id)
                if product is not None:
                    before_products[item.product_id] = product

        order = await self._orders.create(input, locale=locale, customer_id=customer_id)

        # Волна 3, п.C.1 техаудита: уведомление о заказе — вне HTTP-запроса,
        # в отдельном RQ worker-процессе (см. app/tasks/notifications.py).
        # 23.08.2026: через safe_enqueue (app/core/queue.py) — заказ выше
        # уже успешно сохранён в БД, недоступность Redis в этот момент не
        # должна возвращать клиенту 500 на "оформить заказ" (см. докстринг
        # safe_enqueue про риск задвоения заказа при повторной попытке).
        #
        # items_summary собирается здесь, а не в задаче — только сервис
        # знает про доменную модель Order/OrderItem; сама задача (и то, что
        # уходит в очередь RQ) — простые примитивы, не доменные объекты,
        # намеренно (см. докстринг notifications.py).
        items_summary = "\n".join(
            f"— {item.product_name_snapshot} ({item.color_name}, {item.size}) × {item.quantity}"
            for item in order.items
        )
        await safe_enqueue(
            send_order_confirmation,
            str(order.id),
            order.order_number,
            order.customer_phone,
            order.customer_name,
            order.total,
            items_summary,
        )

        # 23.08.2026, найдено при аудите перед сдачей: остаток списывается
        # АТОМАРНО внутри self._orders.create() (см. IOrderRepository.create /
        # order_repository.py, п.4 докстринга — прямой `UPDATE ... WHERE
        # stock >= quantity`), В ОБХОД ProductService.adjust_variant_stock —
        # поэтому его алерт "мало на складе" НЕ срабатывал для заказов
        # вообще, хотя оформление заказа — основной канал расхода остатка в
        # реальном магазине (в отличие от разовой ручной правки в админке).
        # Сравнение "до" (запрошено выше, до create()) и "после" — тот же
        # WORSENING_STOCK_TRANSITIONS, что и в ProductService, специально
        # вынесенный в app/domain/enums.py в единственный источник истины,
        # чтобы эти два места не разошлись молча ещё раз.
        after_products: dict[uuid.UUID, Product | None] = {}
        for order_item in order.items:
            before_product = before_products.get(order_item.product_id)
            before_variant = (
                next((v for v in before_product.variants if v.id == order_item.variant_id), None)
                if before_product is not None
                else None
            )
            after_product = after_products.get(order_item.product_id)
            if after_product is None and order_item.product_id not in after_products:
                after_product = await self._products.find_by_id(order_item.product_id)
                after_products[order_item.product_id] = after_product
            after_variant = (
                next((v for v in after_product.variants if v.id == order_item.variant_id), None)
                if after_product is not None
                else None
            )
            if before_variant is None or after_variant is None:
                continue
            if (
                before_variant.availability,
                after_variant.availability,
            ) in WORSENING_STOCK_TRANSITIONS:
                label = (
                    before_product.translations[0].fields.name
                    if before_product is not None and before_product.translations
                    else (
                        before_product.slug
                        if before_product is not None
                        else str(order_item.product_id)
                    )
                )
                await safe_enqueue(
                    send_low_stock_alert,
                    str(order_item.product_id),
                    label,
                    f"{after_variant.size}/{after_variant.color_name}",
                    after_variant.stock,
                )

        return order

    async def update_status(
        self, id: uuid.UUID, status: OrderStatus, *, actor_id: uuid.UUID, actor_name: str
    ) -> Order:
        before = await self._orders.find_by_id(id)
        updated = await self._orders.update_status(id, status)

        if before is not None:
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.ORDER,
                entity_id=id,
                entity_label=updated.order_number,
                action=ActivityAction.STATUS_CHANGE,
                employee_id=actor_id,
                employee_name=actor_name,
                field="status",
                old_value=before.status.value,
                new_value=status.value,
            )

        # 22.08.2026, по делегированию владельца (п.3 changelog'а от
        # 21.08, "думай сам"): "доставлено без отметки об оплате" —
        # единственный способ оплаты сейчас это наложенный платёж (см.
        # докстринг PaymentMethod), курьер мог не довезти наличные до
        # кассы или сотрудник забыл нажать "Отметить оплаченным".
        # Триггерим строго на САМ переход в delivered (before.status !=
        # delivered), а не на каждый повторный вызов — граф переходов
        # статуса (get_next_possible_statuses) и так не даёт повторно
        # перейти в тот же статус раньше, чем дойдёт досюда, но проверка
        # here не помешает при прямом вызове сервиса в обход роутера.
        if (
            before is not None
            and before.status != OrderStatus.DELIVERED
            and updated.status == OrderStatus.DELIVERED
            and updated.payment_status == PaymentStatus.UNPAID
        ):
            await safe_enqueue(
                send_delivered_unpaid_alert,
                str(updated.id),
                updated.order_number,
                updated.customer_name,
                updated.total,
            )
        return updated

    async def mark_as_paid(self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str) -> Order:
        """
        Волна 1, п.1.5 техаудита от 2026-07-06: сотрудник фиксирует факт
        получения оплаты (наложенный платёж). Административное действие —
        в отличие от `create()`, пишется в `ActivityLog`.
        """
        before = await self._orders.find_by_id(id)
        updated = await self._orders.mark_as_paid(id)

        if before is not None:
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.ORDER,
                entity_id=id,
                entity_label=updated.order_number,
                action=ActivityAction.UPDATE,
                employee_id=actor_id,
                employee_name=actor_name,
                field="payment_status",
                old_value=before.payment_status.value,
                new_value=updated.payment_status.value,
            )
        return updated

    async def mark_as_dispatched(
        self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str
    ) -> Order:
        """
        2026-08-11, Telegram-интеграция (по запросу владельца): сотрудник
        фиксирует передачу заказа во внешнюю службу доставки (BTS и
        подобные — без API-интеграции, см. докстринг `mark_as_dispatched`
        в интерфейсе репозитория). Уведомление клиенту ставится в очередь
        ТОЛЬКО если у заказа есть привязанный аккаунт (`customer_id` — не
        гость) И этот аккаунт подключил Telegram (`telegram_chat_id`
        заполнен) — иначе никто не получит сообщение, но само действие
        (отметка отправки) всё равно фиксируется, это не ошибка.
        """
        before = await self._orders.find_by_id(id)
        updated = await self._orders.mark_as_dispatched(id)

        if before is not None:
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.ORDER,
                entity_id=id,
                entity_label=updated.order_number,
                action=ActivityAction.UPDATE,
                employee_id=actor_id,
                employee_name=actor_name,
                field="dispatched_at",
                old_value=None,
                new_value=updated.dispatched_at.isoformat() if updated.dispatched_at else None,
            )

        if updated.customer_id is not None:
            customer = await self._customers.find_by_id(updated.customer_id)
            if customer is not None and customer.telegram_chat_id:
                await safe_enqueue(
                    send_order_dispatched,
                    str(updated.id),
                    updated.order_number,
                    customer.telegram_chat_id,
                )
        return updated

    def get_next_possible_statuses(self, current: OrderStatus) -> list[OrderStatus]:
        """Зеркало `OrderService.getNextPossibleStatuses` — чистая функция, без похода в БД."""
        return ORDER_STATUS_FLOW[current]
