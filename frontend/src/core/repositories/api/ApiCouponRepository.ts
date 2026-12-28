import type { Coupon } from '@/core/domain'
import type { ICouponRepository, CouponCreateInput, CouponValidationResult } from '@/core/repositories/interfaces/ICouponRepository'
import { httpClient } from './httpClient'

export class ApiCouponRepository implements ICouponRepository {
  async findAll(): Promise<Coupon[]> {
    return httpClient<Coupon[]>('/coupons')
  }

  async findByCode(code: string): Promise<Coupon | null> {
    // Нет отдельного эндпоинта поиска по коду (список купонов невелик,
    // проверка кода при чекауте идёт через отдельный POST /coupons/validate,
    // не через этот метод) — фильтруем на клиенте по уже загруженному списку.
    const all = await this.findAll()
    return all.find((c) => c.code.toLowerCase() === code.toLowerCase()) ?? null
  }

  /**
   * Проверка купона на чекауте — публичный `POST /coupons/validate`, а не
   * `findByCode()`/`GET /coupons` выше: тот список административный
   * (требует `ORDERS_MANAGE`), анонимный покупатель получил бы 401/403.
   */
  async validate(code: string, orderAmount: number): Promise<CouponValidationResult> {
    return httpClient<CouponValidationResult>('/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, orderAmount }),
    })
  }

  async create(input: CouponCreateInput): Promise<Coupon> {
    return httpClient<Coupon>('/coupons', { method: 'POST', body: JSON.stringify(input) })
  }

  async setActive(id: string, isActive: boolean): Promise<Coupon> {
    return httpClient<Coupon>(`/coupons/${id}/active?is_active=${isActive}`, { method: 'PATCH' })
  }

  async incrementUsage(): Promise<Coupon> {
    // Волна 1 backend-аудита сознательно убрала этот путь как отдельное
    // публичное действие: раньше инкремент счётчика использований купона
    // был неатомарным (read → +1 → write) и допускал гонку данных при
    // параллельных заказах. Теперь инкремент — атомарный
    // (`UPDATE ... WHERE used_count < max_uses_total RETURNING`) и
    // выполняется ТОЛЬКО как часть транзакции создания заказа
    // (`OrderRepository.create()`), не как самостоятельное admin-действие.
    throw new Error(
      'incrementUsage() больше не вызывается напрямую — счётчик использований купона ' +
        'инкрементируется атомарно backend при создании заказа (POST /orders)'
    )
  }
}
