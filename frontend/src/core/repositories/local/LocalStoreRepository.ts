import type { Store, Employee } from '@/core/domain'
import type {
  IStoreRepository,
  StoreCreateInput,
  StoreUpdateInput,
} from '../interfaces/IStoreRepository'
import { readCollection, writeCollection, generateId, nowIso } from './storage/localStorageClient'
import { SEED_STORES, SEED_EMPLOYEES } from './storage/seedData'

const KEY = 'stores'

/**
 * 23.09.2026: расширено до полного CRUD — тот же повод, что и у
 * ApiStoreRepository/IStoreRepository (см. их докстринги). delete() несёт
 * ту же защиту "нельзя удалить магазин с привязанными сотрудниками", что
 * и бэкенд (SQLAlchemyStoreRepository.delete) — иначе демо-режим вёл бы
 * себя иначе, чем прод, и путал бы при проверке.
 */
export class LocalStoreRepository implements IStoreRepository {
  private getAll(): Store[] {
    return readCollection<Store>(KEY, SEED_STORES)
  }

  private saveAll(stores: Store[]): void {
    writeCollection(KEY, stores)
  }

  async findAll(): Promise<Store[]> {
    return this.getAll()
  }

  async findById(id: string): Promise<Store | null> {
    return this.getAll().find(s => s.id === id) ?? null
  }

  async create(input: StoreCreateInput): Promise<Store> {
    const now = nowIso()
    const store: Store = {
      id: generateId('store'),
      lat: input.lat,
      lng: input.lng,
      phone: input.phone,
      contactPerson: input.contactPerson ?? undefined,
      isActive: input.isActive ?? true,
      translations: input.translations,
      createdAt: now,
      updatedAt: now,
    }
    this.saveAll([...this.getAll(), store])
    return store
  }

  async update(id: string, input: StoreUpdateInput): Promise<Store> {
    const stores = this.getAll()
    const idx = stores.findIndex(s => s.id === id)
    if (idx === -1) throw new Error(`Store ${id} not found`)
    const updated: Store = {
      ...stores[idx],
      ...input,
      contactPerson: input.contactPerson === null ? undefined : (input.contactPerson ?? stores[idx].contactPerson),
      updatedAt: nowIso(),
    }
    stores[idx] = updated
    this.saveAll(stores)
    return updated
  }

  async delete(id: string): Promise<void> {
    const employees = readCollection<Employee>('employees', SEED_EMPLOYEES)
    const attached = employees.filter(e => e.storeId === id && e.isActive).length
    if (attached > 0) {
      throw new Error(
        `Нельзя удалить — к магазину привязано сотрудников: ${attached}. Сначала переназначьте их на другой магазин.`
      )
    }
    this.saveAll(this.getAll().filter(s => s.id !== id))
  }
}
