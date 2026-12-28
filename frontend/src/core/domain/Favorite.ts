import type { EntityId } from './shared/primitives'

/**
 * Избранное. Не наследует BaseEntity — это связующая запись (join),
 * у которой нет собственного жизненного цикла кроме момента создания.
 */
export interface Favorite {
  customerId: EntityId
  productId: EntityId
  addedAt: string
}
