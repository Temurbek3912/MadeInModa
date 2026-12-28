"""
Зеркало `ICouponRepository.ts`.

Только купоны — на фронте нет отдельного интерфейса для автоматических
`Discount` (скидки на товар/категорию без кода). Соответствующая ORM-таблица
`discounts` уже создана (Фаза B) на будущее, но контракт репозитория для неё
пока не определён — на фронте этого UI ещё нет, добавим интерфейс, когда
появится бизнес-требование (не раньше).
"""

import uuid
from typing import Protocol

from app.domain.entities.discount import Coupon
from app.schemas.discount import CouponCreateInput


class ICouponRepository(Protocol):
    async def find_all(self) -> list[Coupon]: ...

    async def find_by_code(self, code: str) -> Coupon | None: ...

    async def create(self, input: CouponCreateInput) -> Coupon: ...

    async def set_active(self, id: uuid.UUID, is_active: bool) -> Coupon: ...

    async def increment_usage_atomic(self, id: uuid.UUID) -> int | None:
        """
        Атомарно увеличивает `used_count` на 1, ЕСЛИ лимит `max_uses_total`
        ещё не исчерпан (или лимита нет вовсе). Возвращает новое значение
        `used_count` при успехе, `None` — если купон уже исчерпан
        (волна 1, п.1.3 техаудита от 2026-07-06: заменяет прежний
        неатомарный `read → +1 → write`, допускавший гонку данных).

        НЕ коммитит транзакцию самостоятельно — вызывающая сторона
        (`OrderRepository.create()`) коммитит один раз, вместе со списанием
        остатка и созданием заказа, одной атомарной операцией.
        """
        ...
