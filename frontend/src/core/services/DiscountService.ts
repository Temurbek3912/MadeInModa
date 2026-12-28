import { getCouponRepository } from '@/core/repositories/RepositoryFactory'
import type { CouponCreateInput, CouponValidationResult } from '@/core/repositories/interfaces'

class DiscountServiceClass {
  /**
   * Волна 2 интеграции (2026-07): раньше шла через findByCode() → в
   * api-режиме это GET /coupons (административный список, ORDERS_MANAGE) —
   * для анонимного покупателя на чекауте это 401/403. Теперь делегирует в
   * repository.validate(), который в api-режиме бьёт в публичный
   * POST /coupons/validate (см. ApiCouponRepository), а в локальном —
   * использует ту же доменную логику, что и раньше (isCouponValid/
   * calculateDiscountAmount), просто теперь она живёт в LocalCouponRepository,
   * а не дублируется здесь.
   */
  async validateCoupon(code: string, orderAmount: number): Promise<CouponValidationResult> {
    return getCouponRepository().validate(code, orderAmount)
  }

  async listCoupons() {
    return getCouponRepository().findAll()
  }

  async createCoupon(input: CouponCreateInput) {
    return getCouponRepository().create(input)
  }

  async setCouponActive(id: string, isActive: boolean) {
    return getCouponRepository().setActive(id, isActive)
  }
}

export const DiscountService = new DiscountServiceClass()
