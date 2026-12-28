"""
Пагинация (волна 1 техаудита от 2026-07-06, п.1.1).

Два разных представления одной и той же идеи, каждое на своём слое —
тот же принцип разделения DTO/domain, что и в остальном проекте:

- `PagedResult[T]` — внутренний, НЕ Pydantic, контейнер для сервисного
  слоя (`items` + `total`, без знания о представлении страницы/размера
  страницы клиенту — это забота роутера).
- `Page[T]` / `PageMeta` — Pydantic-конверт HTTP-ответа
  (`{"items": [...], "meta": {...}}`), который реально видит клиент.

ВНИМАНИЕ (контракт API меняется): `GET /api/v1/products` и
`GET /api/v1/products/admin` раньше отдавали голый JSON-массив, теперь —
объект `{"items": [...], "meta": {...}}`. Клиентский код (frontend),
ожидающий массив, потребует правки на вызывающей стороне.
"""

from typing import Generic, TypeVar

from app.schemas.base import CamelModel

T = TypeVar("T")


class PagedResult(Generic[T]):
    """Внутренний (не Pydantic) результат постраничного запроса из сервиса."""

    __slots__ = ("items", "total")

    def __init__(self, items: list[T], total: int) -> None:
        self.items = items
        self.total = total


class PageMeta(CamelModel):
    page: int
    page_size: int
    total_items: int
    total_pages: int


class Page(CamelModel, Generic[T]):
    items: list[T]
    meta: PageMeta


def make_page(items: list[T], *, page: int, page_size: int, total_items: int) -> Page[T]:
    total_pages = (total_items + page_size - 1) // page_size if page_size > 0 else 0
    return Page[T](
        items=items,
        meta=PageMeta(
            page=page, page_size=page_size, total_items=total_items, total_pages=total_pages
        ),
    )
