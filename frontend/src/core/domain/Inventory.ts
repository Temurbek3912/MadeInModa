import type { BaseEntity, EntityId } from './shared/primitives'

/**
 * Остаток конкретного варианта на конкретном складе/в конкретном магазине.
 * ProductVariant.stock — это агрегат (сумма всех InventoryRecord для этого варианта),
 * а InventoryRecord — источник истины для детального учёта по точкам продаж.
 */
export interface InventoryRecord extends BaseEntity {
  variantId: EntityId
  storeId: EntityId
  quantity: number
  reservedQuantity: number   // зарезервировано в незавершённых заказах
}

export function getAvailableQuantity(record: InventoryRecord): number {
  return Math.max(0, record.quantity - record.reservedQuantity)
}
