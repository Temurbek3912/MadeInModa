"""Зеркало `IOrderRepository.ts`."""

import uuid
from typing import Protocol

from app.domain.entities.order import Order
from app.domain.enums import Locale, OrderStatus
from app.schemas.order import OrderCreateInput


class IOrderRepository(Protocol):
    async def find_all(self) -> list[Order]: ...

    async def find_by_id(self, id: uuid.UUID) -> Order | None: ...

    async def find_by_order_number(self, order_number: str) -> Order | None:
        """
        Волна 2, п.2.3 техаудита от 2026-07-06: отслеживание заказа гостем
        (`GET /orders/track`). Возвращает заказ по человекочитаемому номеру
        (`#123`), а не по `id` — то, что покупатель реально видит в
        подтверждении заказа. Проверка телефона — на уровне Service
        (`OrderService.track`), не здесь: репозиторий отвечает только за
        поиск, а не за авторизацию доступа.
        """
        ...

    async def create(
        self,
        input: OrderCreateInput,
        *,
        locale: Locale = Locale.RU,
        customer_id: uuid.UUID | None = None,
    ) -> Order:
        """
        Реализация (Фаза E) сама резолвит цену/снимок названия из актуального
        Product/ProductVariant — см. докстринг app/schemas/order.py.

        `locale` (волна 2, п.2.5 техаудита) используется ТОЛЬКО для текста
        сообщений об ошибках (нехватка остатка, невалидный купон) — не
        влияет на сами данные заказа.

        `customer_id` (2026-07): заполняется роутером из ВЕРИФИЦИРОВАННОГО
        access-токена покупателя (см. get_optional_current_customer в
        deps.py), НИКОГДА не берётся из тела запроса напрямую — иначе
        анонимный покупатель мог бы приписать заказ чужому аккаунту,
        подставив произвольный customer_id в JSON. None — гостевой заказ,
        ровно как и раньше.
        """
        ...

    async def find_by_customer_id(self, customer_id: uuid.UUID) -> list[Order]:
        """
        2026-07: заказы вошедшего покупателя (см. GET /orders/my) — для
        гостевых заказов остаётся только /orders/track.
        """
        ...

    async def update_status(self, id: uuid.UUID, status: OrderStatus) -> Order:
        """Должна проверять граф переходов `ORDER_STATUS_FLOW` (domain-слой)."""
        ...

    async def mark_as_paid(self, id: uuid.UUID) -> Order:
        """
        Волна 1, п.1.5 техаудита от 2026-07-06: явная фиксация факта оплаты
        (наложенный платёж — сотрудник отмечает получение денег от курьера/
        на кассе). Не завязано на `OrderStatus` — заказ может быть доставлен,
        но ещё не оплачен, и наоборот (магазинная предоплата) — см.
        докстринг `PaymentStatus` в app/domain/enums.py.
        """
        ...

    async def mark_as_dispatched(self, id: uuid.UUID) -> Order:
        """
        2026-08-11, Telegram-интеграция (по запросу владельца): сотрудник
        вручную отмечает передачу заказа во внешнюю службу доставки — как и
        у `mark_as_paid` выше, отдельное измерение от `OrderStatus` (см.
        докстринг `Order.dispatched_at`). Поднимает `ConflictError`, если
        заказ уже отмечен (повторная отметка — почти наверняка случайность/
        двойной клик, а не намеренное действие).
        """
        ...

    async def find_co_purchased_product_ids(
        self, product_id: uuid.UUID, *, min_orders: int = 2, limit: int = 4
    ) -> list[uuid.UUID]:
        """
        2026-08-11, "также покупают с этим" (по запросу владельца — НАСТОЯЩАЯ
        версия, не переименованное "похожие товары"): другие товары, которые
        встречались В ТОМ ЖЕ заказе, что и `product_id`, хотя бы в
        `min_orders` разных заказах (порог против случайных единичных
        совпадений — один раз купили вместе не значит "часто покупают
        вместе"), отсортированные по количеству совместных заказов по
        убыванию. Отменённые заказы (`OrderStatus.CANCELLED`) не считаются —
        это не состоявшаяся покупка. Пустой список — нормальный случай для
        товара без достаточной истории (магазин молодой/товар новый), а не
        ошибка; вызывающий код (ProductService.get_also_bought) должен
        просто не показывать секцию, а не подставлять что-то взамен.
        """
        ...
