"""Зеркало `DiscountDTO`/`DiscountCreateInput` (из IDiscountRepository.ts)."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import Field, model_validator

from app.domain.enums import DiscountType
from app.schemas.base import CamelModel


class DiscountDTO(CamelModel):
    id: uuid.UUID
    product_id: uuid.UUID | None
    # 2026-08-11: денормализовано для админки — список скидок не должен
    # заставлять фронт отдельно резолвить product_id → название товара
    # (N+1 запросов на каждую строку таблицы).
    product_name: str | None
    category_id: uuid.UUID | None
    # 22.08.2026: та же денормализация, что и product_name выше, теперь и
    # для категории — см. докстринг DiscountCampaignService про снятие
    # ограничения "только product_id" от 11.08.
    category_name: str | None
    type: DiscountType
    value: int
    starts_at: datetime
    ends_at: datetime
    is_active: bool
    applied_at: datetime | None


class DiscountCreateInput(CamelModel):
    """
    `product_ids` — список, а не одиночный `product_id`: "выбрать несколько
    товаров под акцию" и "выбрать один" — по требованию владельца — один и
    тот же вызов с массивом длины N или 1, не два разных API. Каждый
    элемент создаёт СВОЮ строку `Discount` (одна скидка = один товар в БД),
    но все получают одинаковые type/value/starts_at/ends_at — это единая
    акция с точки зрения админа, просто применённая к нескольким товарам сразу.

    22.08.2026: альтернатива — `category_id`, скидка на ВСЮ категорию
    целиком, одной строкой `Discount` в БД (не по строке на товар — состав
    категории может меняться, дублировать его в момент создания скидки
    было бы снимком, а не живой связью). Ровно одно из двух полей должно
    быть задано — либо список товаров, либо категория, не оба сразу и не
    ни одного (см. `_exactly_one_target` ниже).
    """

    product_ids: list[uuid.UUID] | None = Field(default=None, min_length=1, max_length=200)
    category_id: uuid.UUID | None = None
    type: DiscountType
    value: int = Field(gt=0)
    starts_at: datetime
    ends_at: datetime

    @model_validator(mode="after")
    def _exactly_one_target(self) -> DiscountCreateInput:
        has_products = bool(self.product_ids)
        has_category = self.category_id is not None
        if has_products == has_category:  # оба сразу или ни одного
            raise ValueError(
                "Укажите либо productIds, либо categoryId — не оба сразу и не ни одного"
            )
        return self

    @model_validator(mode="after")
    def _ends_after_starts(self) -> DiscountCreateInput:
        if self.ends_at <= self.starts_at:
            raise ValueError("endsAt должен быть позже startsAt")
        return self

    @model_validator(mode="after")
    def _percentage_value_in_range(self) -> DiscountCreateInput:
        if self.type == DiscountType.PERCENTAGE and self.value > 100:
            raise ValueError("value для типа 'percentage' не может быть больше 100")
        return self


class DiscountUpdateInput(CamelModel):
    """
    Правка одной уже существующей скидки (один товар). Массового
    редактирования нет — если нужно поменять несколько сразу, это по сути
    новая акция (создать заново через bulk create), а не правка старой.
    """

    type: DiscountType
    value: int = Field(gt=0)
    starts_at: datetime
    ends_at: datetime
    is_active: bool = True

    @model_validator(mode="after")
    def _ends_after_starts(self) -> DiscountUpdateInput:
        if self.ends_at <= self.starts_at:
            raise ValueError("endsAt должен быть позже startsAt")
        return self
