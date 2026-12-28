import type { EntityId, Locale, Category } from '@/core/domain'
import { getCategoryRepository, getProductRepository } from '@/core/repositories/RepositoryFactory'
import type { CategoryCreateInput, CategoryUpdateInput } from '@/core/repositories/interfaces'
import type { CategoryDTO } from '@/core/dto/OrderDTO'

class CategoryServiceClass {
  /** Подвал и блок категорий на главной просят один и тот же список одновременно — второй запрос ждёт первый (не кэш). */
  private pendingList = new Map<Locale, Promise<CategoryDTO[]>>()

  async list(locale: Locale): Promise<CategoryDTO[]> {
    const existing = this.pendingList.get(locale)
    if (existing) return existing
    const shared: Promise<CategoryDTO[]> = getCategoryRepository().listPublic(locale).finally(() => {
      // Убираем только СВОЮ запись: после create/update (clear) мог начаться уже новый запрос.
      if (this.pendingList.get(locale) === shared) this.pendingList.delete(locale)
    })
    this.pendingList.set(locale, shared)
    return shared
  }

  async create(input: CategoryCreateInput): Promise<Category> {
    this.pendingList.clear()
    return getCategoryRepository().create(input)
  }

  async update(id: EntityId, input: CategoryUpdateInput): Promise<Category> {
    this.pendingList.clear()
    return getCategoryRepository().update(id, input)
  }

  /** Возвращает ошибку вместо удаления, если в категории есть товары — защита от потери данных. */
  async remove(id: EntityId): Promise<{ ok: boolean; reason?: string }> {
    const products = await getProductRepository().findAll()
    const count = products.filter(p => p.categoryId === id).length
    if (count > 0) {
      return { ok: false, reason: `Нельзя удалить — в категории ${count} товар(ов). Сначала переместите или удалите товары.` }
    }
    this.pendingList.clear()
    await getCategoryRepository().delete(id)
    return { ok: true }
  }

  async listAllForAdmin(): Promise<Category[]> {
    return getCategoryRepository().findAll()
  }
}

export const CategoryService = new CategoryServiceClass()
