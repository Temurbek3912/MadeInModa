import type { EntityId } from '@/core/domain'

export interface IFavoriteRepository {
  findByCustomerId(customerId: EntityId): Promise<EntityId[]>  // массив productId
  toggle(customerId: EntityId, productId: EntityId): Promise<boolean>  // возвращает новое состояние (true = добавлено)
}
