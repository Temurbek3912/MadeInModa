import type { BaseEntity, EntityId } from './shared/primitives'

export type DiscountType = 'percentage' | 'fixed_amount'

/** Скидка, применённая на уровне товара/категории (не требует кода купона). */
export interface Discount extends BaseEntity {
  productId: EntityId | null     // null если скидка применяется к целой категории
  /** Денормализовано для админки (не нужно резолвить отдельно) — null, если скидка на категорию. */
  productName: string | null
  categoryId: EntityId | null
  /** 22.08.2026: та же денормализация, что и у productName — null, если скидка на товар(ы). */
  categoryName: string | null
  type: DiscountType
  value: number                  // 20 (=20%) или 50000 (=50000 сум), зависит от type
  startsAt: string
  endsAt: string
  isActive: boolean
  /** 2026-08-11: null — ещё не применена к цене (ждёт startsAt). См. DiscountCampaignService на backend. */
  appliedAt: string | null
}

/** Купон — код, который покупатель вводит сам в корзине. */
export interface Coupon extends BaseEntity {
  code: string                   // напр. "WELCOME10", уникален
  type: DiscountType
  value: number
  minOrderAmount?: number
  maxUsesTotal?: number
  maxUsesPerCustomer?: number
  usedCount: number
  startsAt: string
  endsAt: string
  isActive: boolean
}

export function isCouponValid(coupon: Coupon, orderAmount: number, now: Date = new Date()): boolean {
  if (!coupon.isActive) return false
  if (now < new Date(coupon.startsAt) || now > new Date(coupon.endsAt)) return false
  if (coupon.maxUsesTotal && coupon.usedCount >= coupon.maxUsesTotal) return false
  if (coupon.minOrderAmount && orderAmount < coupon.minOrderAmount) return false
  return true
}

export function calculateDiscountAmount(type: DiscountType, value: number, baseAmount: number): number {
  if (type === 'percentage') return Math.round(baseAmount * (value / 100))
  return Math.min(value, baseAmount)
}
