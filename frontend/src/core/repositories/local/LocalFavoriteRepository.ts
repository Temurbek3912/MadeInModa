import type { Favorite } from '@/core/domain'
import type { IFavoriteRepository } from '../interfaces/IFavoriteRepository'
import { readCollection, writeCollection, nowIso } from './storage/localStorageClient'

const KEY = 'favorites'

export class LocalFavoriteRepository implements IFavoriteRepository {
  private getAll(): Favorite[] {
    return readCollection<Favorite>(KEY, [])
  }

  private saveAll(favorites: Favorite[]): void {
    writeCollection(KEY, favorites)
  }

  async findByCustomerId(customerId: string): Promise<string[]> {
    return this.getAll().filter(f => f.customerId === customerId).map(f => f.productId)
  }

  async toggle(customerId: string, productId: string): Promise<boolean> {
    const favorites = this.getAll()
    const exists = favorites.some(f => f.customerId === customerId && f.productId === productId)
    if (exists) {
      this.saveAll(favorites.filter(f => !(f.customerId === customerId && f.productId === productId)))
      return false
    }
    this.saveAll([...favorites, { customerId, productId, addedAt: nowIso() }])
    return true
  }
}
