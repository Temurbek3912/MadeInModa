import type { Category, Locale, Product } from '@/core/domain'
import { toCategoryDTO } from '@/core/dto/mappers/categoryMapper'
import type { CategoryDTO } from '@/core/dto/OrderDTO'
import type { ICategoryRepository, CategoryCreateInput, CategoryUpdateInput } from '../interfaces/ICategoryRepository'
import { readCollection, writeCollection, generateId, nowIso } from './storage/localStorageClient'
import { SEED_CATEGORIES, SEED_PRODUCTS } from './storage/seedData'

const KEY = 'categories'

function slugify(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9а-яёўқғҳ\s-]/gi, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-')
}

export class LocalCategoryRepository implements ICategoryRepository {
  private getAll(): Category[] {
    return readCollection<Category>(KEY, SEED_CATEGORIES)
  }

  private saveAll(categories: Category[]): void {
    writeCollection(KEY, categories)
  }

  async findAll(): Promise<Category[]> {
    return [...this.getAll()].sort((a, b) => a.order - b.order)
  }

  async listPublic(locale: Locale): Promise<CategoryDTO[]> {
    const products = readCollection<Product>('products', SEED_PRODUCTS)
    const counts = new Map<string, number>()
    for (const p of products) {
      if (p.status === 'active') counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1)
    }
    return (await this.findAll()).map(c => toCategoryDTO(c, locale, counts.get(c.id) ?? 0))
  }

  async findById(id: string): Promise<Category | null> {
    return this.getAll().find(c => c.id === id) ?? null
  }

  async findBySlug(slug: string): Promise<Category | null> {
    return this.getAll().find(c => c.slug === slug) ?? null
  }

  async create(input: CategoryCreateInput): Promise<Category> {
    const categories = this.getAll()
    const now = nowIso()
    const ruName = input.translations.find(t => t.locale === 'ru')?.fields.name ?? 'category'
    const baseSlug = input.slug || slugify(ruName)
    let slug = baseSlug
    let suffix = 1
    while (categories.some(c => c.slug === slug)) slug = `${baseSlug}-${suffix++}`

    const category: Category = {
      id: generateId('cat'),
      slug,
      parentId: input.parentId ?? null,
      emoji: input.emoji,
      colorFrom: input.colorFrom,
      colorTo: input.colorTo,
      imageUrl: input.imageUrl ?? null,
      order: categories.length + 1,
      translations: input.translations,
      seo: input.seo,
      createdAt: now,
      updatedAt: now,
    }

    this.saveAll([...categories, category])
    return category
  }

  async update(id: string, input: CategoryUpdateInput): Promise<Category> {
    const categories = this.getAll()
    const idx = categories.findIndex(c => c.id === id)
    if (idx === -1) throw new Error(`Category ${id} not found`)
    const updated: Category = { ...categories[idx], ...input, updatedAt: nowIso() }
    categories[idx] = updated
    this.saveAll(categories)
    return updated
  }

  async delete(id: string): Promise<void> {
    this.saveAll(this.getAll().filter(c => c.id !== id))
  }
}
