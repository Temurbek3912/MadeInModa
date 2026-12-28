import type { Store } from '@/core/domain'
import type {
  IStoreRepository,
  StoreCreateInput,
  StoreUpdateInput,
} from '@/core/repositories/interfaces/IStoreRepository'
import { ApiError, httpClient } from './httpClient'

/**
 * `/full` — все переводы сразу (см. докстринг ApiProductRepository — тот же
 * принцип). 23.09.2026: POST/PATCH `/stores` уже возвращают полный объект
 * (`StoreFullDTO` на бэкенде) — в отличие от ApiCategoryRepository, лишний
 * повторный запрос `/full` после записи не нужен.
 */
export class ApiStoreRepository implements IStoreRepository {
  async findAll(): Promise<Store[]> {
    return httpClient<Store[]>('/stores/full')
  }

  async findById(id: string): Promise<Store | null> {
    try {
      return await httpClient<Store>(`/stores/${id}/full`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null
      throw err
    }
  }

  async create(input: StoreCreateInput): Promise<Store> {
    return httpClient<Store>('/stores', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  }

  async update(id: string, input: StoreUpdateInput): Promise<Store> {
    return httpClient<Store>(`/stores/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  }

  async delete(id: string): Promise<void> {
    await httpClient<void>(`/stores/${id}`, { method: 'DELETE' })
  }
}
