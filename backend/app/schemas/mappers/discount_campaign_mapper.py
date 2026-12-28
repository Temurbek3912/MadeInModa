"""Зеркало `discountCampaignMapper.ts`."""

from app.domain.entities.discount import Discount
from app.schemas.discount_campaign import DiscountDTO


def to_discount_dto(
    discount: Discount, product_name: str | None, category_name: str | None = None
) -> DiscountDTO:
    return DiscountDTO(
        id=discount.id,
        product_id=discount.product_id,
        product_name=product_name,
        category_id=discount.category_id,
        category_name=category_name,
        type=discount.type,
        value=discount.value,
        starts_at=discount.starts_at,
        ends_at=discount.ends_at,
        is_active=discount.is_active,
        applied_at=discount.applied_at,
    )
