"""
Реализация `ICategoryRepository` на SQLAlchemy 2.0 (async).

`delete()` поднимает `ConflictError`, если в категории остались товары —
зеркало защитной проверки из `CategoryService.ts` (`Нельзя удалить — в
категории N товар(ов)...`). На фронте эта проверка жила в Service-слое;
здесь она в репозитории, т.к. бизнес-правило неразрывно связано с самим
действием удаления на уровне БД (подсчёт нужно делать в той же транзакции,
что и сама проверка перед DELETE, иначе возможна гонка). Service-слой
(`CategoryService`, ниже) просто вызывает `delete()` и не дублирует проверку.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.db.models.category import Category as CategoryORM
from app.db.models.category import CategorySeoTranslation, CategoryTranslation
from app.db.models.product import Product as ProductORM
from app.domain.entities.category import Category
from app.repositories.sqlalchemy.mappers import category_orm_to_domain
from app.repositories.sqlalchemy.product_helpers import slugify
from app.schemas.category import CategoryCreateInput, CategoryUpdateInput


class SQLAlchemyCategoryRepository:
    """Реализует протокол `ICategoryRepository` (app/repositories/interfaces)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_all(self) -> list[Category]:
        result = await self._session.execute(
            select(CategoryORM)
            .where(CategoryORM.deleted_at.is_(None))
            .order_by(CategoryORM.order, CategoryORM.created_at)
        )
        return [category_orm_to_domain(row) for row in result.scalars().all()]

    async def find_by_id(self, id: uuid.UUID) -> Category | None:
        orm = await self._get_active_orm(id)
        return category_orm_to_domain(orm) if orm else None

    async def find_by_slug(self, slug: str) -> Category | None:
        result = await self._session.execute(
            select(CategoryORM).where(CategoryORM.slug == slug, CategoryORM.deleted_at.is_(None))
        )
        orm = result.scalar_one_or_none()
        return category_orm_to_domain(orm) if orm else None

    async def create(self, input: CategoryCreateInput) -> Category:
        ru_name = next((t.fields.name for t in input.translations if t.locale == "ru"), "category")
        slug = await self._unique_slug(input.slug or slugify(ru_name))

        orm = CategoryORM(
            slug=slug,
            parent_id=input.parent_id,
            emoji=input.emoji,
            color_from=input.color_from,
            color_to=input.color_to,
            image_url=input.image_url,
            order=0,
            translations=[
                CategoryTranslation(
                    locale=t.locale, name=t.fields.name, description=t.fields.description
                )
                for t in input.translations
            ],
            seo=[
                CategorySeoTranslation(
                    locale=s.locale,
                    meta_title=s.fields.meta_title,
                    meta_description=s.fields.meta_description,
                    keywords=s.fields.keywords,
                    canonical=s.fields.canonical,
                    og_image=s.fields.og_image,
                )
                for s in input.seo
            ],
        )
        self._session.add(orm)
        await self._session.commit()

        created = await self.find_by_id(orm.id)
        assert created is not None  # noqa: S101 — только что создали в этой же транзакции
        return created

    async def update(self, id: uuid.UUID, input: CategoryUpdateInput) -> Category:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise NotFoundError(f"Категория {id} не найдена")

        if input.translations is not None:
            orm.translations = [
                CategoryTranslation(
                    locale=t.locale, name=t.fields.name, description=t.fields.description
                )
                for t in input.translations
            ]
        if input.seo is not None:
            orm.seo = [
                CategorySeoTranslation(
                    locale=s.locale,
                    meta_title=s.fields.meta_title,
                    meta_description=s.fields.meta_description,
                    keywords=s.fields.keywords,
                    canonical=s.fields.canonical,
                    og_image=s.fields.og_image,
                )
                for s in input.seo
            ]
        if input.emoji is not None:
            orm.emoji = input.emoji
        if input.color_from is not None:
            orm.color_from = input.color_from
        if input.color_to is not None:
            orm.color_to = input.color_to
        # image_url: явный `null` в запросе = убрать фото (вернуться к иконке);
        # поле не передано = не трогать.
        if "image_url" in input.model_fields_set:
            orm.image_url = input.image_url
        if input.parent_id is not None:
            orm.parent_id = input.parent_id
        if input.slug is not None and input.slug != orm.slug:
            orm.slug = await self._unique_slug(input.slug, exclude_id=id)

        await self._session.commit()

        updated = await self.find_by_id(id)
        assert updated is not None  # noqa: S101
        return updated

    async def delete(self, id: uuid.UUID) -> None:
        orm = await self._get_active_orm(id)
        if orm is None:
            raise NotFoundError(f"Категория {id} не найдена")

        count_result = await self._session.execute(
            select(func.count(ProductORM.id)).where(
                ProductORM.category_id == id, ProductORM.deleted_at.is_(None)
            )
        )
        product_count = count_result.scalar_one()
        if product_count > 0:
            raise ConflictError(
                f"Нельзя удалить — в категории {product_count} товар(ов). "
                "Сначала переместите или удалите товары."
            )

        orm.deleted_at = datetime.now(UTC)
        await self._session.commit()

    async def _unique_slug(self, base_slug: str, exclude_id: uuid.UUID | None = None) -> str:
        slug = base_slug
        suffix = 1
        while await self._slug_exists(slug, exclude_id):
            suffix += 1
            slug = f"{base_slug}-{suffix}"
        return slug

    async def _slug_exists(self, slug: str, exclude_id: uuid.UUID | None) -> bool:
        query = select(CategoryORM.id).where(
            CategoryORM.slug == slug, CategoryORM.deleted_at.is_(None)
        )
        if exclude_id is not None:
            query = query.where(CategoryORM.id != exclude_id)
        result = await self._session.execute(query)
        return result.scalar_one_or_none() is not None

    async def _get_active_orm(self, id: uuid.UUID) -> CategoryORM | None:
        result = await self._session.execute(
            select(CategoryORM).where(CategoryORM.id == id, CategoryORM.deleted_at.is_(None))
        )
        return result.scalar_one_or_none()
