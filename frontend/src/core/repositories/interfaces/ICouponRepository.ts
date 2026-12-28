import type { Coupon, EntityId } from '@/core/domain'

export interface CouponCreateInput {
  code: string
  type: Coupon['type']
  value: number
  minOrderAmount?: number
  maxUsesTotal?: number
  maxUsesPerCustomer?: number
  startsAt: string
  endsAt: string
}

/** Зеркалит `CouponValidationResult` на backend (`app/schemas/discount.py`). */
export interface CouponValidationResult {
  ok: boolean
  discountAmount: number
  reason?: string
}

export interface ICouponRepository {
  findAll(): Promise<Coupon[]>
  findByCode(code: string): Promise<Coupon | null>
  /**
   * Проверка кода купона на чекауте — зеркалит публичный `POST /coupons/validate`
   * на backend (в отличие от `findAll()`/`findByCode()` выше, которые в api-режиме
   * идут через `GET /coupons` — этот список административный, требует
   * `ORDERS_MANAGE`, и анонимному покупателю недоступен).
   */
  validate(code: string, orderAmount: number): Promise<CouponValidationResult>
  create(input: CouponCreateInput): Promise<Coupon>
  setActive(id: EntityId, isActive: boolean): Promise<Coupon>
  incrementUsage(id: EntityId): Promise<Coupon>
}
