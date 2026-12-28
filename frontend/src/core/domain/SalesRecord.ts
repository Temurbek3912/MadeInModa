import type { BaseEntity, EntityId } from './shared/primitives'

/**
 * Запись офлайн-продажи в магазине — НЕ то же самое, что Order (заказ с сайта).
 * Продавец вручную фиксирует факт продажи в физической точке через POS-форму
 * в админке. Используется для учёта оборота магазина и списания остатка.
 */
export interface SalesRecord extends BaseEntity {
  productId: EntityId
  variantId: EntityId
  productNameSnapshot: string
  size: string
  colorName: string
  quantity: number
  unitPrice: number
  storeId: EntityId
  storeNameSnapshot: string
  employeeId: EntityId
  employeeNameSnapshot: string
}
