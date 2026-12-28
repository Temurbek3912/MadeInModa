"""
Реализация `IFavoriteRepository` на SQLAlchemy 2.0 (async).

Порт `LocalFavoriteRepository.ts`. Составной PK `(customer_id, product_id)`
(Фаза B) делает `toggle()` тривиальным — не нужно вручную проверять
дубликаты перед вставкой, БД сама гарантирует уникальность.
"""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.favorite import Favorite as FavoriteORM


class SQLAlchemyFavoriteRepository:
    """Реализует протокол `IFavoriteRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_by_customer_id(self, customer_id: uuid.UUID) -> list[uuid.UUID]:
        result = await self._session.execute(
            select(FavoriteORM.product_id).where(FavoriteORM.customer_id == customer_id)
        )
        return list(result.scalars().all())

    async def toggle(self, customer_id: uuid.UUID, product_id: uuid.UUID) -> bool:
        existing = await self._session.get(FavoriteORM, (customer_id, product_id))
        if existing is not None:
            await self._session.delete(existing)
            await self._session.commit()
            return False

        self._session.add(FavoriteORM(customer_id=customer_id, product_id=product_id))
        await self._session.commit()
        return True
