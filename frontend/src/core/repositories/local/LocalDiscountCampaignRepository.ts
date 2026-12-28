import type { Category, Discount, DiscountType, Product } from '@/core/domain'
import { calculateDiscountAmount, resolveCategoryTranslation, DEFAULT_LOCALE } from '@/core/domain'
import type {
  DiscountCreateInput,
  DiscountUpdateInput,
  IDiscountCampaignRepository,
} from '../interfaces/IDiscountCampaignRepository'
import { generateId, nowIso, readCollection, writeCollection } from './storage/localStorageClient'

const KEY = 'discounts'
const PRODUCTS_KEY = 'products'
const CATEGORIES_KEY = 'categories'

/**
 * Зеркало `DiscountCampaignService.reconcile_due_discounts()` на backend —
 * та же логика (снимок цены в compareAtPrice при применении, откат при
 * истечении), продублирована здесь, потому что в режиме `local` (демо без
 * backend) её вообще неоткуда взять с сервера. Вызывается перед КАЖДЫМ
 * findAll() — то же решение, что и `GET /discounts` на backend
 * (реконсиляция "на лету" при просмотре списка), просто без отдельного
 * фонового цикла (в браузере ему просто негде жить между перезагрузками
 * страницы).
 */
function reconcile(discounts: Discount[]): Discount[] {
  const now = new Date()
  const products = readCollection<Product>(PRODUCTS_KEY, [])
  let productsChanged = false

  function findProduct(id: string): Product | undefined {
    return products.find(p => p.id === id)
  }

  /** 22.08.2026: ТЕКУЩИЙ состав категории на момент apply/revert — тот же принцип, что и на backend (см. докстринг DiscountCampaignService). */
  function productsInCategory(categoryId: string): Product[] {
    return products.filter(p => p.categoryId === categoryId)
  }

  function revertProduct(product: Product) {
    for (const v of product.variants) {
      if (v.compareAtPrice != null) {
        v.price = v.compareAtPrice
        v.compareAtPrice = undefined
      }
    }
    productsChanged = true
  }

  function applyProduct(product: Product, d: Discount) {
    for (const v of product.variants) {
      if (!v.isActive) continue
      const original = v.price
      v.compareAtPrice = original
      v.price = Math.max(0, original - calculateDiscountAmount(d.type, d.value, original))
    }
    productsChanged = true
  }

  const updated = discounts.map(d => {
    if (!d.isActive || (!d.productId && !d.categoryId)) return d

    if (d.appliedAt && new Date(d.endsAt) <= now) {
      if (d.productId) {
        const product = findProduct(d.productId)
        if (product) revertProduct(product)
      } else if (d.categoryId) {
        for (const product of productsInCategory(d.categoryId)) revertProduct(product)
      }
      return { ...d, isActive: false }
    }

    if (!d.appliedAt && new Date(d.startsAt) <= now) {
      if (d.productId) {
        const product = findProduct(d.productId)
        if (product) applyProduct(product, d)
      } else if (d.categoryId) {
        for (const product of productsInCategory(d.categoryId)) applyProduct(product, d)
      }
      return { ...d, appliedAt: nowIso() }
    }

    return d
  })

  if (productsChanged) writeCollection(PRODUCTS_KEY, products)
  if (updated.some((d, i) => d !== discounts[i])) writeCollection(KEY, updated)
  return updated
}

export class LocalDiscountCampaignRepository implements IDiscountCampaignRepository {
  async findAll(): Promise<Discount[]> {
    return reconcile(readCollection<Discount>(KEY, []))
  }

  async create(input: DiscountCreateInput): Promise<Discount[]> {
    const existing = readCollection<Discount>(KEY, [])

    // 22.08.2026: снятие ограничения "только productIds" — зеркалит
    // DiscountCampaignService.create() на backend (см. докстринг там).
    if (input.categoryId) {
      const categories = readCollection<Category>(CATEGORIES_KEY, [])
      const category = categories.find(c => c.id === input.categoryId)
      const categoryName = category
        ? resolveCategoryTranslation(category, DEFAULT_LOCALE, DEFAULT_LOCALE).name
        : null
      const created: Discount = {
        id: generateId('discount'),
        createdAt: nowIso(),
        updatedAt: nowIso(),
        productId: null,
        productName: null,
        categoryId: input.categoryId,
        categoryName,
        type: input.type as DiscountType,
        value: input.value,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        isActive: true,
        appliedAt: null,
      }
      writeCollection(KEY, [...existing, created])
      return [created]
    }

    const products = readCollection<Product>(PRODUCTS_KEY, [])
    const created: Discount[] = (input.productIds ?? []).map(productId => ({
      id: generateId('discount'),
      createdAt: nowIso(),
      updatedAt: nowIso(),
      productId,
      productName: products.find(p => p.id === productId)?.translations.find(t => t.locale === 'ru')?.fields.name ?? null,
      categoryId: null,
      categoryName: null,
      type: input.type as DiscountType,
      value: input.value,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      isActive: true,
      appliedAt: null,
    }))
    writeCollection(KEY, [...existing, ...created])
    return created
  }

  async update(id: string, input: DiscountUpdateInput): Promise<Discount> {
    const discounts = readCollection<Discount>(KEY, [])
    const idx = discounts.findIndex(d => d.id === id)
    if (idx === -1) throw new Error(`Скидка ${id} не найдена`)
    const updated: Discount = { ...discounts[idx], ...input, updatedAt: nowIso() }
    discounts[idx] = updated
    writeCollection(KEY, discounts)
    return updated
  }

  async delete(id: string): Promise<void> {
    const discounts = readCollection<Discount>(KEY, [])
    const discount = discounts.find(d => d.id === id)
    // 2026-08-11: если скидка уже применена — сначала откатываем цену
    // немедленно, зеркалит DiscountCampaignService.remove() на backend.
    // 22.08.2026: то же самое для categoryId — по ТЕКУЩЕМУ составу категории.
    if (discount?.appliedAt) {
      const products = readCollection<Product>(PRODUCTS_KEY, [])
      const affected = discount.productId
        ? products.filter(p => p.id === discount.productId)
        : discount.categoryId
          ? products.filter(p => p.categoryId === discount.categoryId)
          : []
      if (affected.length > 0) {
        for (const product of affected) {
          for (const v of product.variants) {
            if (v.compareAtPrice != null) {
              v.price = v.compareAtPrice
              v.compareAtPrice = undefined
            }
          }
        }
        writeCollection(PRODUCTS_KEY, products)
      }
    }
    writeCollection(
      KEY,
      discounts.filter(d => d.id !== id)
    )
  }
}
