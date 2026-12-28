import type { Coupon } from '@/core/domain'
import { isCouponValid, calculateDiscountAmount } from '@/core/domain'
import type { ICouponRepository, CouponCreateInput, CouponValidationResult } from '../interfaces/ICouponRepository'
import { readCollection, writeCollection, generateId, nowIso } from './storage/localStorageClient'

const KEY = 'coupons'

export class LocalCouponRepository implements ICouponRepository {
  private getAll(): Coupon[] {
    return readCollection<Coupon>(KEY, [])
  }

  private saveAll(coupons: Coupon[]): void {
    writeCollection(KEY, coupons)
  }

  async findAll(): Promise<Coupon[]> {
    return this.getAll()
  }

  async findByCode(code: string): Promise<Coupon | null> {
    return this.getAll().find(c => c.code.toUpperCase() === code.toUpperCase()) ?? null
  }

  async validate(code: string, orderAmount: number): Promise<CouponValidationResult> {
    const coupon = await this.findByCode(code)
    if (!coupon) return { ok: false, discountAmount: 0, reason: 'Купон не найден' }
    if (!isCouponValid(coupon, orderAmount)) {
      return { ok: false, discountAmount: 0, reason: 'Купон недействителен или условия не выполнены' }
    }
    return { ok: true, discountAmount: calculateDiscountAmount(coupon.type, coupon.value, orderAmount) }
  }

  async create(input: CouponCreateInput): Promise<Coupon> {
    const now = nowIso()
    const coupon: Coupon = { id: generateId('coupon'), ...input, usedCount: 0, isActive: true, createdAt: now, updatedAt: now }
    this.saveAll([coupon, ...this.getAll()])
    return coupon
  }

  async setActive(id: string, isActive: boolean): Promise<Coupon> {
    const coupons = this.getAll()
    const idx = coupons.findIndex(c => c.id === id)
    if (idx === -1) throw new Error(`Coupon ${id} not found`)
    coupons[idx] = { ...coupons[idx], isActive, updatedAt: nowIso() }
    this.saveAll(coupons)
    return coupons[idx]
  }

  async incrementUsage(id: string): Promise<Coupon> {
    const coupons = this.getAll()
    const idx = coupons.findIndex(c => c.id === id)
    if (idx === -1) throw new Error(`Coupon ${id} not found`)
    coupons[idx] = { ...coupons[idx], usedCount: coupons[idx].usedCount + 1, updatedAt: nowIso() }
    this.saveAll(coupons)
    return coupons[idx]
  }
}
