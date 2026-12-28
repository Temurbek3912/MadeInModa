"""
Reviews router — тонкий HTTP-слой над ReviewService.

Создание и просмотр опубликованных отзывов — публичные (покупательский
сценарий, без аутентификации сотрудника — то же доверие к client-side
`customerId`, что и на фронте, см. докстринг `app/db/models/review.py`).
Модерация — административное действие.

Решение по правам на модерацию: на фронте раздел модерации отзывов ещё не
построен (`ReviewsView.tsx` не существует, "Отзывы покупателей" — просто
выключенный тумблер в `SettingsView.tsx`), поэтому явно назначенного
Permission для этого действия не было. Использую `PRODUCTS_MANAGE` —
отзыв прикреплён к товару, модерация контента товара логически относится
к той же категории прав, что и редактирование самого товара.

ВАЖНО: здесь намеренно нет `from __future__ import annotations` — см.
тот же комментарий в `orders.py` (несовместимо с `@limiter.limit()`).
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, status

from app.core.deps import CurrentUser, ReviewServiceDep, require_permission
from app.core.rate_limit import limiter, reviews_limit
from app.domain.enums import Permission
from app.schemas.review import ReviewCreateInput, ReviewDTO

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.get(
    "/product/{product_id}",
    response_model=list[ReviewDTO],
    summary="Опубликованные отзывы товара (публичный)",
)
async def list_reviews_for_product(product_id: UUID, service: ReviewServiceDep) -> list[ReviewDTO]:
    reviews = await service.list_for_product(product_id)
    return [ReviewDTO.model_validate(r) for r in reviews]


@router.get(
    "/product/{product_id}/rating",
    response_model=dict[str, float],
    summary="Средний рейтинг товара (публичный)",
)
async def get_average_rating(product_id: UUID, service: ReviewServiceDep) -> dict[str, float]:
    rating = await service.average_rating(product_id)
    return {"averageRating": rating}


@router.post(
    "",
    response_model=ReviewDTO,
    status_code=status.HTTP_201_CREATED,
    summary="Оставить отзыв (публичный, требует модерации перед публикацией)",
)
@limiter.limit(reviews_limit)
async def create_review(
    request: Request, body: ReviewCreateInput, service: ReviewServiceDep
) -> ReviewDTO:
    review = await service.create(body)
    return ReviewDTO.model_validate(review)


@router.patch("/{id}/moderate", response_model=ReviewDTO, summary="Опубликовать/скрыть отзыв")
async def moderate_review(
    id: UUID,
    is_published: bool,
    service: ReviewServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.PRODUCTS_MANAGE))],
) -> ReviewDTO:
    review = await service.moderate(
        id, is_published, actor_id=current_user.id, actor_name=current_user.full_name
    )
    return ReviewDTO.model_validate(review)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT, summary="Удалить отзыв")
async def delete_review(
    id: UUID,
    service: ReviewServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.PRODUCTS_MANAGE))],
) -> None:
    await service.remove(id, actor_id=current_user.id, actor_name=current_user.full_name)
