import type { IFavoriteRepository } from '@/core/repositories/interfaces/IFavoriteRepository'
import { httpClient } from './httpClient'

export class ApiFavoriteRepository implements IFavoriteRepository {
  async findByCustomerId(customerId: string): Promise<string[]> {
    return httpClient<string[]>(`/favorites/${customerId}`)
  }

  async toggle(customerId: string, productId: string): Promise<boolean> {
    const res = await httpClient<{ isFavorite: boolean }>(
      `/favorites/${customerId}/${productId}/toggle`,
      { method: 'POST' }
    )
    return res.isFavorite
  }
}
