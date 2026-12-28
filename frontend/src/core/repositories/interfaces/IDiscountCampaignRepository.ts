import type { Discount, DiscountType, EntityId } from '@/core/domain'

/**
 * Зеркало `IDiscountCampaignRepository` на backend. Отдельно от
 * `ICouponRepository` — это скидки по товару/сроку, без кода купона (см.
 * докстринг `Discount` в core/domain/Discount.ts).
 */
export interface DiscountCreateInput {
  /** Один или несколько товаров под одну акцию — "выбрать несколько" и "выбрать один" это один и тот же вызов. */
  productIds?: EntityId[]
  /** 22.08.2026: альтернатива productIds — скидка на всю категорию. Ровно одно из двух полей, не оба сразу. */
  categoryId?: EntityId
  type: DiscountType
  value: number
  startsAt: string
  endsAt: string
}

export interface DiscountUpdateInput {
  type: DiscountType
  value: number
  startsAt: string
  endsAt: string
  isActive: boolean
}

export interface IDiscountCampaignRepository {
  findAll(): Promise<Discount[]>
  create(input: DiscountCreateInput): Promise<Discount[]>
  update(id: EntityId, input: DiscountUpdateInput): Promise<Discount>
  delete(id: EntityId): Promise<void>
}
