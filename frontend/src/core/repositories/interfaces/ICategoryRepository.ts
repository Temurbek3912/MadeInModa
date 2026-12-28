import type { Category, EntityId, Locale } from '@/core/domain'
import type { CategoryDTO } from '@/core/dto/OrderDTO'

export interface CategoryCreateInput {
  translations: Category['translations']
  seo: Category['seo']
  emoji: string
  colorFrom: string
  colorTo: string
  /** `null` при изменении — убрать фото; не передавать — не менять. */
  imageUrl?: string | null
  parentId?: EntityId | null
  slug?: string
}

export type CategoryUpdateInput = Partial<CategoryCreateInput>

export interface ICategoryRepository {
  findAll(): Promise<Category[]>
  /**
   * Витрина: категории, уже разрешённые на язык, с числом АКТИВНЫХ товаров в каждой, в порядке `order`.
   * 05.11.2026: раньше это считал сервис, выгружая ВЕСЬ каталог (`/products/full` со всеми переводами,
   * вариантами и фото) ради одного числа на категорию, и так на каждой странице (подвал + блок категорий).
   * В режиме API это один запрос `GET /categories?locale=` — backend считает `GROUP BY` в SQL.
   */
  listPublic(locale: Locale): Promise<CategoryDTO[]>
  findById(id: EntityId): Promise<Category | null>
  findBySlug(slug: string): Promise<Category | null>
  create(input: CategoryCreateInput): Promise<Category>
  update(id: EntityId, input: CategoryUpdateInput): Promise<Category>
  delete(id: EntityId): Promise<void>
}
