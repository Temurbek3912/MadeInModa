"""Зеркало `Favorite.ts`."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime


@dataclass(kw_only=True)
class Favorite:
    """
    Не наследует BaseEntity — это связующая запись (join) без собственного `id`
    и без `updated_at` (она либо существует, либо удалена — не редактируется).
    В ORM (Фаза B) — composite PK (customer_id, product_id), как зафиксировано
    в техническом долге #3 хендоффа.
    """

    customer_id: uuid.UUID
    product_id: uuid.UUID
    added_at: datetime
