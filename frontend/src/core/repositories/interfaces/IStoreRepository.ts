import type { Store, EntityId } from '@/core/domain'

/**
 * 23.09.2026: до этой правки был только read — не было ни одной админ-панели
 * для управления магазинами вообще. По прямому запросу владельца ("сделай
 * так чтобы информацию о магазинах можно было менять, добавлять новые,
 * удалять старые") — полноценный CRUD, по образцу ICategoryRepository.
 */
export interface StoreCreateInput {
  translations: Store['translations']
  lat: number
  lng: number
  phone: string
  contactPerson?: string | null
  isActive?: boolean
}

export type StoreUpdateInput = Partial<StoreCreateInput>

export interface IStoreRepository {
  findAll(): Promise<Store[]>
  findById(id: EntityId): Promise<Store | null>
  create(input: StoreCreateInput): Promise<Store>
  update(id: EntityId, input: StoreUpdateInput): Promise<Store>
  delete(id: EntityId): Promise<void>
}
