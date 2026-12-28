import type { BaseEntity, EntityId } from './shared/primitives'

export type ActivityEntityType = 'product' | 'variant' | 'category' | 'employee' | 'order' | 'coupon' | 'site_theme' | 'store'  // 23.09.2026: store — CRUD магазинов
export type ActivityAction = 'create' | 'update' | 'delete' | 'status_change'

/**
 * Универсальный журнал изменений — заменяет старый ChangeLogEntry,
 * который покрывал только price/stock товара. Теперь логируется
 * любое значимое действие сотрудника над любой сущностью.
 */
export interface ActivityLog extends BaseEntity {
  entityType: ActivityEntityType
  entityId: EntityId
  entityLabel: string        // человекочитаемое название сущности на момент действия
  action: ActivityAction
  field?: string              // напр. "price", если action === 'update'
  oldValue?: string
  newValue?: string
  employeeId: EntityId
  employeeName: string
}
