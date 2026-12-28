"""
Зеркало `DiscountCampaignService.ts`.

2026-08-11, по запросу владельца: "скидку можно ставить с определённого
периода до определённого момента... по истечении времени цена должна
вернуться на старую... можно сразу несколько товаров выбирать под акцию,
также и по отдельности по одному".

`reconcile_due_discounts()` — единственное место, которое РЕАЛЬНО переставляет
`variant.price`/`compare_at_price` (через IProductRepository.apply_discount_to_product/
revert_discount_for_product). Вызывается из фонового цикла в
`app/main.py` (lifespan) каждые несколько минут — в проекте нет ни Celery,
ни APScheduler, а для магазина с человеческим темпом акций (не
высокочастотная торговля) периодическая проверка раз в несколько минут —
более чем достаточная точность, не стоило тащить новую тяжёлую зависимость
ради этого. Каждый вызов идемпотентен и дешёв (индексированный WHERE по
`applied_at`/`starts_at`/`ends_at` — обычно возвращает пустой список, то
есть по факту почти всегда no-op).

22.08.2026: снято ограничение "только product_id" от 11.08 — скидка на
целую КАТЕГОРИЮ (`category_id`) теперь тоже применяется/откатывается в
`reconcile_due_discounts()`, не только на конкретный товар. Одна строка
`Discount` на всю категорию (не по строке на товар — состав категории
живой, см. докстринг `DiscountCreateInput`), поэтому apply/revert для
category-скидки — это цикл по ТЕКУЩИМ товарам категории на момент
apply/revert, а не по снимку на момент создания скидки.

Осознанное упрощение (в духе "человеческий темп акций" из абзаца выше, не
высокочастотная логика): товар, добавленный в категорию ПОСЛЕ apply
(discount.applied_at уже проставлен), скидку не получит до следующей
акции — `applied_at` общий на всю скидку, а не per-product флаг, найти
и доотловить "опоздавшие" товары `find_due_to_apply()` не может (он
матчится по `applied_at IS NULL` на уровне скидки, не товара). Обратное
для revert: если товар ПОКИНУЛ категорию до истечения срока (сменил
category_id вручную), его цена не будет откачена автоматически — цикл
revert берёт ТЕКУЩИЙ состав категории на момент revert, этого товара в
нём уже нет. Для товара, добавленного/убранного из категории через
`ProductService.update()` во время активной category-скидки, это значит
ручную сверку цены — в масштабах "несколько раз в месяц меняем акции
вручную" это принятый компромисс, не баг.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from app.domain.entities.category import resolve_category_translation
from app.domain.entities.discount import Discount
from app.domain.entities.product import resolve_product_translation
from app.domain.enums import DEFAULT_LOCALE, ActivityAction, ActivityEntityType
from app.repositories.interfaces.category_repository import ICategoryRepository
from app.repositories.interfaces.discount_campaign_repository import IDiscountCampaignRepository
from app.repositories.interfaces.product_repository import IProductRepository, ProductQuery
from app.schemas.discount_campaign import DiscountCreateInput, DiscountDTO, DiscountUpdateInput
from app.schemas.mappers.discount_campaign_mapper import to_discount_dto
from app.services.activity_log_service import ActivityLogService


class DiscountCampaignService:
    def __init__(
        self,
        repository: IDiscountCampaignRepository,
        product_repository: IProductRepository,
        category_repository: ICategoryRepository,
        activity_log: ActivityLogService,
    ) -> None:
        self._repository = repository
        self._products = product_repository
        self._categories = category_repository
        self._activity_log = activity_log

    async def list_all(self) -> list[DiscountDTO]:
        discounts = await self._repository.find_all()
        names = await self._resolve_product_names(discounts)
        category_names = await self._resolve_category_names(discounts)
        return [
            to_discount_dto(
                d,
                names.get(d.product_id) if d.product_id else None,
                category_names.get(d.category_id) if d.category_id else None,
            )
            for d in discounts
        ]

    async def create(
        self, input: DiscountCreateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> list[DiscountDTO]:
        """
        Один вызов — один или несколько товаров (`input.product_ids`), но
        КАЖДЫЙ получает свою собственную строку `Discount` в БД — это
        удобство создания ("одна акция сразу на несколько вещей"), не
        единая сущность "кампания" на уровне данных.

        22.08.2026: либо это, либо `input.category_id` — ровно одна строка
        `Discount` на всю категорию (см. докстринг `DiscountCreateInput`,
        валидатор `_exactly_one_target` гарантирует, что задано ровно
        одно из двух ещё на уровне схемы, сюда оба сразу не попадут).
        """
        if input.category_id is not None:
            discount = await self._repository.create_for_category(
                input.category_id, input.type, input.value, input.starts_at, input.ends_at
            )
            period = f"{input.starts_at:%d.%m.%Y}–{input.ends_at:%d.%m.%Y}"
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.PRODUCT,
                entity_id=input.category_id,
                entity_label="Плановая скидка на категорию",
                action=ActivityAction.CREATE,
                employee_id=actor_id,
                employee_name=actor_name,
                field="discount",
                new_value=f"{input.value} ({input.type.value}), {period}",
            )
            category_names = await self._resolve_category_names([discount])
            return [to_discount_dto(discount, None, category_names.get(input.category_id))]

        created: list[Discount] = []
        for product_id in input.product_ids or []:
            discount = await self._repository.create_for_product(
                product_id, input.type, input.value, input.starts_at, input.ends_at
            )
            created.append(discount)
            period = f"{input.starts_at:%d.%m.%Y}–{input.ends_at:%d.%m.%Y}"
            await self._activity_log.record_change(
                entity_type=ActivityEntityType.PRODUCT,
                entity_id=product_id,
                entity_label="Плановая скидка",
                action=ActivityAction.CREATE,
                employee_id=actor_id,
                employee_name=actor_name,
                field="discount",
                new_value=f"{input.value} ({input.type.value}), {period}",
            )
        names = await self._resolve_product_names(created)
        return [
            to_discount_dto(d, names.get(d.product_id) if d.product_id else None) for d in created
        ]

    async def update(
        self, id: uuid.UUID, input: DiscountUpdateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> DiscountDTO:
        discount = await self._repository.update(id, input)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.PRODUCT,
            entity_id=discount.product_id or discount.category_id or discount.id,
            entity_label="Плановая скидка — изменение",
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        names = await self._resolve_product_names([discount])
        category_names = await self._resolve_category_names([discount])
        return to_discount_dto(
            discount,
            names.get(discount.product_id) if discount.product_id else None,
            category_names.get(discount.category_id) if discount.category_id else None,
        )

    async def remove(self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str) -> None:
        """
        Если скидка уже ПРИМЕНЕНА (applied_at задан) — сначала откатываем
        цену немедленно, а не оставляем товар с заниженной ценой без
        действующей скидки в БД (что было бы неотличимо от бага). 22.08.2026:
        для category_id — откат по ТЕКУЩЕМУ составу категории, тот же
        принцип, что и в reconcile_due_discounts (см. докстринг модуля).
        """
        discount = await self._repository.find_by_id(id)
        if discount is None:
            return
        if discount.applied_at is not None:
            if discount.product_id is not None:
                await self._products.revert_discount_for_product(discount.product_id)
            elif discount.category_id is not None:
                for product_id in await self._products_in_category(discount.category_id):
                    await self._products.revert_discount_for_product(product_id)
        await self._repository.delete(id)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.PRODUCT,
            entity_id=discount.product_id or discount.category_id or discount.id,
            entity_label="Плановая скидка — отмена",
            action=ActivityAction.DELETE,
            employee_id=actor_id,
            employee_name=actor_name,
        )

    async def reconcile_due_discounts(self) -> None:
        """
        Вызывается и из HTTP-роутера (список скидок в админке — сверка
        "на лету" перед показом), и из фонового цикла в lifespan (см.
        докстринг модуля). Порядок: сначала откаты (иначе скидка, у
        которой starts_at и ends_at внутри одного и того же интервала
        сверки, применилась бы и тут же тихо повисла применённой навсегда).
        """
        now = datetime.now(UTC)

        for discount in await self._repository.find_due_to_revert(now):
            if discount.product_id is not None:
                await self._products.revert_discount_for_product(discount.product_id)
            elif discount.category_id is not None:
                for product_id in await self._products_in_category(discount.category_id):
                    await self._products.revert_discount_for_product(product_id)
            await self._repository.mark_reverted(discount.id)

        for discount in await self._repository.find_due_to_apply(now):
            if discount.product_id is not None:
                await self._products.apply_discount_to_product(
                    discount.product_id, discount.type, discount.value
                )
            elif discount.category_id is not None:
                for product_id in await self._products_in_category(discount.category_id):
                    await self._products.apply_discount_to_product(
                        product_id, discount.type, discount.value
                    )
            else:
                # ни product_id, ни category_id — не должно случиться, схема
                # гарантирует одно из двух
                continue
            await self._repository.mark_applied(discount.id, now)

    async def _resolve_product_names(self, discounts: list[Discount]) -> dict[uuid.UUID, str]:
        product_ids = {d.product_id for d in discounts if d.product_id is not None}
        names: dict[uuid.UUID, str] = {}
        for product_id in product_ids:
            product = await self._products.find_by_id(product_id)
            if product is not None:
                names[product_id] = resolve_product_translation(product, DEFAULT_LOCALE).name
        return names

    async def _resolve_category_names(self, discounts: list[Discount]) -> dict[uuid.UUID, str]:
        """22.08.2026: та же денормализация, что и у _resolve_product_names выше,
        для DiscountDTO.category_name."""
        category_ids = {d.category_id for d in discounts if d.category_id is not None}
        names: dict[uuid.UUID, str] = {}
        for category_id in category_ids:
            category = await self._categories.find_by_id(category_id)
            if category is not None:
                names[category_id] = resolve_category_translation(category, DEFAULT_LOCALE).name
        return names

    async def _products_in_category(self, category_id: uuid.UUID) -> list[uuid.UUID]:
        """
        22.08.2026: ТЕКУЩИЙ состав категории на момент вызова (не снимок на
        момент создания скидки) — см. докстринг модуля про apply/revert по
        живому составу. `limit=None` в ProductQuery — без LIMIT/OFFSET,
        весь каталог категории целиком (см. дефолт `limit: int | None = None`
        в ProductQuery — тот же контракт, что уже использует каталог сайта
        для "без пагинации").
        """
        page = await self._products.find_page(ProductQuery(category_id=category_id))
        return [p.id for p in page.items]
