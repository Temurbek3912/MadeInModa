import type { Locale, Store, EntityId } from '@/core/domain'
import { DEFAULT_LOCALE } from '@/core/domain'
import { getStoreRepository } from '@/core/repositories/RepositoryFactory'
import type { StoreCreateInput, StoreUpdateInput } from '@/core/repositories/interfaces/IStoreRepository'

export interface StoreDTO {
  id: string
  name: string
  address: string
  city: string
  hours: string
  phone: string
  contactPerson?: string
  lat: number
  lng: number
  isActive: boolean
}

function toStoreDTO(store: Store, locale: Locale): StoreDTO {
  const t = store.translations.find(x => x.locale === locale)?.fields
    ?? store.translations.find(x => x.locale === DEFAULT_LOCALE)?.fields
    ?? { name: '', address: '', city: '', hours: '' }

  return {
    id: store.id,
    name: t.name, address: t.address, city: t.city, hours: t.hours,
    phone: store.phone, contactPerson: store.contactPerson,
    lat: store.lat, lng: store.lng, isActive: store.isActive,
  }
}

class StoreServiceClass {
  async list(locale: Locale): Promise<StoreDTO[]> {
    const stores = await getStoreRepository().findAll()
    return stores.map(s => toStoreDTO(s, locale))
  }

  async getById(id: string, locale: Locale): Promise<StoreDTO | null> {
    const store = await getStoreRepository().findById(id)
    return store ? toStoreDTO(store, locale) : null
  }

  /* 23.09.2026: витрина (list/getById выше) отдаёт StoreDTO под одну
     конкретную локаль — для формы редактирования в админке нужны ВСЕ
     переводы сразу, поэтому здесь — сырые Store-сущности, как и у
     CategoryService.listAllForAdmin(). */
  async listAllForAdmin(): Promise<Store[]> {
    return getStoreRepository().findAll()
  }

  async create(input: StoreCreateInput): Promise<Store> {
    return getStoreRepository().create(input)
  }

  async update(id: EntityId, input: StoreUpdateInput): Promise<Store> {
    return getStoreRepository().update(id, input)
  }

  /** Возвращает ошибку вместо удаления, если к магазину привязаны сотрудники —
   *  сама защита уже реализована в репозиториях (Api/Local), здесь просто
   *  превращаем брошенную ошибку в {ok, reason}, удобное для формы. */
  async remove(id: EntityId): Promise<{ ok: boolean; reason?: string }> {
    try {
      await getStoreRepository().delete(id)
      return { ok: true }
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : 'Не удалось удалить магазин' }
    }
  }
}

export const StoreService = new StoreServiceClass()
