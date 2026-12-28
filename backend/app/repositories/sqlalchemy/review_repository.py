"""Реализация `IReviewRepository` на SQLAlchemy 2.0 (async). Порт `LocalReviewRepository.ts`."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.db.models.review import Review as ReviewORM
from app.domain.entities.review import Review
from app.schemas.review import ReviewCreateInput


def _orm_to_domain(orm: ReviewORM) -> Review:
    return Review(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        product_id=orm.product_id,
        customer_id=orm.customer_id,
        customer_name=orm.customer_name,
        rating=orm.rating,  # type: ignore[arg-type]
        comment=orm.comment,
        is_published=orm.is_published,
    )


class SQLAlchemyReviewRepository:
    """Реализует протокол `IReviewRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_by_product_id(self, product_id: uuid.UUID) -> list[Review]:
        result = await self._session.execute(
            select(ReviewORM)
            .where(ReviewORM.product_id == product_id, ReviewORM.deleted_at.is_(None))
            .order_by(ReviewORM.created_at.desc())
        )
        return [_orm_to_domain(row) for row in result.scalars().all()]

    async def create(self, input: ReviewCreateInput) -> Review:
        orm = ReviewORM(
            product_id=input.product_id,
            customer_id=input.customer_id,
            customer_name=input.customer_name,
            rating=input.rating,
            comment=input.comment,
            is_published=False,  # требует модерации — как и на фронте
        )
        self._session.add(orm)
        await self._session.commit()
        await self._session.refresh(orm)
        return _orm_to_domain(orm)

    async def set_published(self, id: uuid.UUID, is_published: bool) -> Review:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise NotFoundError(f"Отзыв {id} не найден")
        orm.is_published = is_published
        await self._session.commit()
        await self._session.refresh(orm)
        return _orm_to_domain(orm)

    async def delete(self, id: uuid.UUID) -> None:
        orm = await self._get_active_orm(id)
        if orm is None:
            return
        orm.deleted_at = datetime.now(UTC)
        await self._session.commit()

    async def _get_active_orm(self, id: uuid.UUID) -> ReviewORM | None:
        result = await self._session.execute(
            select(ReviewORM).where(ReviewORM.id == id, ReviewORM.deleted_at.is_(None))
        )
        return result.scalar_one_or_none()
