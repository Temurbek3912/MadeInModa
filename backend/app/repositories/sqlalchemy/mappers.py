"""
ORM-модель -> domain-сущность. Симметрично `app/schemas/mappers/*.py`
(domain -> DTO), только на один слой ближе к БД. Репозитории (Фаза D/E)
возвращают наружу ИСКЛЮЧИТЕЛЬНО domain-сущности (`app/domain/entities/*`),
никогда не отдают ORM-объекты выше своего собственного слоя — иначе
Service-слой получил бы скрытую зависимость от SQLAlchemy lazy-loading.
"""

from app.db.models.category import Category as CategoryORM
from app.db.models.customer import Customer as CustomerORM
from app.db.models.employee import Employee as EmployeeORM
from app.db.models.product import Product as ProductORM
from app.db.models.product import ProductImage as ProductImageORM
from app.db.models.product import ProductVariant as ProductVariantORM
from app.domain.entities.category import Category as CategoryDomain
from app.domain.entities.customer import Customer as CustomerDomain
from app.domain.entities.employee import Employee as EmployeeDomain
from app.domain.entities.product import ImageAltFields, ImageSrcsetEntry
from app.domain.entities.product import Product as ProductDomain
from app.domain.entities.product import ProductImage as ProductImageDomain
from app.domain.entities.product import ProductVariant as ProductVariantDomain
from app.domain.entities.shared import (
    CategoryTranslationFields,
    ProductTranslationFields,
    SeoMetaFields,
    Translation,
)
from app.domain.enums import (
    Locale,
    Permission,
    ProductStatus,
    RoleName,
    Season,
    VariantAvailability,
)


def employee_orm_to_domain(orm: EmployeeORM) -> EmployeeDomain:
    return EmployeeDomain(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        full_name=orm.full_name,
        login=orm.login,
        role=RoleName(orm.role),
        store_id=orm.store_id,
        phone=orm.phone,
        permissions=[Permission(p) for p in orm.permissions],
        is_active=orm.is_active,
        last_login_at=orm.last_login_at,
    )


def customer_orm_to_domain(orm: CustomerORM) -> CustomerDomain:
    return CustomerDomain(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        full_name=orm.full_name,
        email=orm.email,
        phone=orm.phone,
        preferred_locale=Locale(orm.preferred_locale),
        google_sub=orm.google_sub,
        avatar_url=orm.avatar_url,
        last_login_at=orm.last_login_at,
        telegram_chat_id=orm.telegram_chat_id,
        telegram_link_token=orm.telegram_link_token,
    )


def product_image_orm_to_domain(orm: ProductImageORM) -> ProductImageDomain:
    return ProductImageDomain(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        product_id=orm.product_id,
        variant_id=orm.variant_id,
        url=orm.url,
        srcset=[
            ImageSrcsetEntry(
                width=int(entry["width"]), url=str(entry["url"]), url_webp=str(entry["urlWebp"])
            )
            for entry in (orm.srcset or [])
        ],
        alt_translations=[
            Translation(locale=t.locale, fields=ImageAltFields(alt=t.alt))
            for t in orm.alt_translations
        ],
        order=orm.order,
        is_primary=orm.is_primary,
    )


def product_variant_orm_to_domain(orm: ProductVariantORM) -> ProductVariantDomain:
    return ProductVariantDomain(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        product_id=orm.product_id,
        size=orm.size,
        color_name=orm.color_name,
        color_hex=orm.color_hex,
        sku=orm.sku,
        price=orm.price,
        compare_at_price=orm.compare_at_price,
        stock=orm.stock,
        availability=VariantAvailability(orm.availability),
        images=[product_image_orm_to_domain(i) for i in orm.images],
        is_active=orm.is_active,
    )


def product_orm_to_domain(orm: ProductORM) -> ProductDomain:
    return ProductDomain(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        slug=orm.slug,
        category_id=orm.category_id,
        brand=orm.brand,
        base_price=orm.base_price,
        status=ProductStatus(orm.status),
        is_new=orm.is_new,
        is_trending=orm.is_trending,
        is_featured=orm.is_featured,
        season=Season(orm.season),
        translations=[
            Translation(
                locale=t.locale,
                fields=ProductTranslationFields(
                    name=t.name,
                    description=t.description,
                    composition=t.composition,
                    care_instructions=t.care_instructions,
                ),
            )
            for t in orm.translations
        ],
        seo=[
            Translation(
                locale=s.locale,
                fields=SeoMetaFields(
                    meta_title=s.meta_title,
                    meta_description=s.meta_description,
                    keywords=s.keywords,
                    canonical=s.canonical,
                    og_image=s.og_image,
                ),
            )
            for s in orm.seo
        ],
        variants=[product_variant_orm_to_domain(v) for v in orm.variants],
        images=[product_image_orm_to_domain(i) for i in orm.images],
        tags=list(orm.tags),
    )


def category_orm_to_domain(orm: CategoryORM) -> CategoryDomain:
    return CategoryDomain(
        id=orm.id,
        created_at=orm.created_at,
        updated_at=orm.updated_at,
        slug=orm.slug,
        parent_id=orm.parent_id,
        emoji=orm.emoji,
        color_from=orm.color_from,
        color_to=orm.color_to,
        image_url=orm.image_url,
        order=orm.order,
        translations=[
            Translation(
                locale=t.locale,
                fields=CategoryTranslationFields(name=t.name, description=t.description),
            )
            for t in orm.translations
        ],
        seo=[
            Translation(
                locale=s.locale,
                fields=SeoMetaFields(
                    meta_title=s.meta_title,
                    meta_description=s.meta_description,
                    keywords=s.keywords,
                    canonical=s.canonical,
                    og_image=s.og_image,
                ),
            )
            for s in orm.seo
        ],
    )
