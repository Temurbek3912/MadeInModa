import type { Product, ProductImage, ProductVariant, Translation, ImageAltFields, Category } from '@/core/domain'
import { SUPPORTED_LOCALES } from '@/core/domain'
import type {
  IProductRepository,
  ProductCreateInput,
  ProductUpdateInput,
  ProductPage,
  ProductPageQuery,
  ProductFacets,
  ColorFacet,
} from '../interfaces/IProductRepository'
import { toProductSummaryDTO } from '@/core/dto/mappers/productMapper'
import type { ProductSummaryDTO } from '@/core/dto/ProductDTO'
import { readCollection, writeCollection, generateId, nowIso } from './storage/localStorageClient'
import { SEED_PRODUCTS, SEED_CATEGORIES } from './storage/seedData'

const KEY = 'products'

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9а-яёўқғҳ\s-]/gi, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

function generateSku(brand: string, size: string, colorName: string, index: number): string {
  const brandCode = brand.replace(/\s+/g, '').slice(0, 4).toUpperCase()
  const colorCode = colorName.replace(/\s+/g, '').slice(0, 2).toUpperCase()
  return `${brandCode}-${size}-${colorCode}-${index}`
}

/**
 * Разворачивает один введённый alt-текст на все поддерживаемые локали.
 * Если для какой-то локали есть перевод названия товара — используется он
 * (более релевантно для SEO, чем повтор одной и той же строки на 3 языках).
 * Иначе на все локали идёт введённый alt как есть — лучше неидеальный alt,
 * чем пустой (для accessibility и избежания ошибок Lighthouse).
 */
function buildAltTranslations(rawAlt: string, productTranslations: Product['translations']): Translation<ImageAltFields>[] {
  return SUPPORTED_LOCALES.map(locale => {
    const productName = productTranslations.find(t => t.locale === locale)?.fields.name
    return { locale, fields: { alt: productName || rawAlt } }
  })
}

function buildVariants(productId: string, brand: string, input: ProductCreateInput['variants'], productTranslations: Product['translations']): ProductVariant[] {
  const now = nowIso()
  return input.map((v, i) => {
    const stock = v.stock
    return {
      id: generateId('var'),
      productId,
      size: v.size,
      colorName: v.colorName,
      colorHex: v.colorHex,
      sku: generateSku(brand, v.size, v.colorName, i + 1),
      price: v.price ?? 0,
      compareAtPrice: v.compareAtPrice,
      stock,
      availability: stock === 0 ? 'out_of_stock' : stock <= 3 ? 'low_stock' : 'in_stock',
      images: (v.images ?? []).map((img, idx) => ({
        id: generateId('img'),
        productId,
        variantId: null, // присваивается после создания варианта — см. примечание ниже
        url: img.url,
        altTranslations: buildAltTranslations(img.alt, productTranslations),
        order: idx,
        isPrimary: idx === 0,
        createdAt: now,
        updatedAt: now,
      })),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    }
  })
}

/**
 * НЕ порт из старой версии этого файла (такой логики раньше не было) —
 * зеркалит `sort_facet_sizes()` на backend (`product_helpers.py`), 1:1 та
 * же логика, чтобы локальный и api-режимы не расходились в UX. Простой
 * `.sort()` даёт алфавитный порядок строк, бессмысленный для размеров
 * ('L' < 'M' < 'S' < 'XL'); здесь — буквенные размеры одежды в
 * естественном порядке, числовые (обувь и т.п.) — по возрастанию после них.
 */
const LETTER_SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '4XL', '5XL']

function sortFacetSizes(sizes: string[]): string[] {
  function rank(size: string): [number, number, string] {
    const upper = size.toUpperCase()
    const letterIndex = LETTER_SIZE_ORDER.indexOf(upper)
    if (letterIndex !== -1) return [0, letterIndex, size]
    if (/^\d+$/.test(size)) return [1, Number(size), size]
    return [2, 0, size]
  }
  return [...sizes].sort((a, b) => {
    const [ga, ia] = rank(a)
    const [gb, ib] = rank(b)
    if (ga !== gb) return ga - gb
    if (ia !== ib) return ia - ib
    return a.localeCompare(b)
  })
}

export class LocalProductRepository implements IProductRepository {
  private getAll(): Product[] {
    return readCollection<Product>(KEY, SEED_PRODUCTS)
  }

  private saveAll(products: Product[]): void {
    writeCollection(KEY, products)
  }

  async findAll(): Promise<Product[]> {
    return this.getAll()
  }

  /**
   * Офлайн-демо: локальный каталог маленький (seed-данные), поэтому
   * фильтрация в памяти — приемлемо (см. докстринг findPage в
   * IProductRepository.ts). ApiProductRepository делает то же самое
   * фактически на backend, одним запросом.
   */
  async findPage(query: ProductPageQuery): Promise<ProductPage<ProductSummaryDTO>> {
    let filtered = this.getAll().filter(p => p.status === 'active')

    if (query.categorySlug) {
      const categories = readCollection<Category>('categories', SEED_CATEGORIES)
      const category = categories.find(c => c.slug === query.categorySlug)
      if (category) filtered = filtered.filter(p => p.categoryId === category.id)
    }
    if (query.brands?.length) {
      filtered = filtered.filter(p => query.brands!.includes(p.brand))
    }
    if (query.sizes?.length) {
      filtered = filtered.filter(p => p.variants.some(v => v.isActive && query.sizes!.includes(v.size)))
    }
    if (query.colors?.length) {
      filtered = filtered.filter(p => p.variants.some(v => v.isActive && query.colors!.includes(v.colorName)))
    }
    if (query.inStockOnly) {
      filtered = filtered.filter(p => p.variants.some(v => v.isActive && v.stock > 0))
    }
    if (query.ids) filtered = filtered.filter(p => query.ids!.includes(p.id))
    if (query.isNew) filtered = filtered.filter(p => p.isNew)
    if (query.isSale) filtered = filtered.filter(p => p.variants.some(v => v.compareAtPrice))
    // 2026-08-11: 'all' — товар, актуальный круглый год, остаётся видимым
    // при фильтре по ЛЮБОМУ конкретному сезону (зеркалит SQL в
    // product_repository.py::_apply_filters на backend).
    if (query.season) {
      filtered = filtered.filter(p => p.season === query.season || p.season === 'all')
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      filtered = filtered.filter(p => p.variants.some(v =>
        v.isActive
        && (query.minPrice === undefined || v.price >= query.minPrice)
        && (query.maxPrice === undefined || v.price <= query.maxPrice)
      ))
    }
    if (query.search) {
      const q = query.search.toLowerCase()
      filtered = filtered.filter(p =>
        p.brand.toLowerCase().includes(q) ||
        p.translations.some(t => t.fields.name.toLowerCase().includes(q) || t.fields.description.toLowerCase().includes(q))
      )
    }

    const dtos = filtered.map(p => toProductSummaryDTO(p, query.locale))

    if (query.sort === 'price_asc') dtos.sort((a, b) => a.minPrice - b.minPrice)
    if (query.sort === 'price_desc') dtos.sort((a, b) => b.minPrice - a.minPrice)
    // 'newest' и 'popular' — по исходному порядку каталога, как и раньше в ProductService.listFiltered.

    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 24
    const totalItems = dtos.length
    const totalPages = pageSize > 0 ? Math.ceil(totalItems / pageSize) : 0
    const start = (page - 1) * pageSize
    const items = dtos.slice(start, start + pageSize)

    return { items, page, pageSize, totalItems, totalPages }
  }

  /**
   * Зеркалит backend get_catalog_facets() (та же логика: только активные
   * товары/варианты, один детерминированный hex на имя цвета, тот же
   * порядок размеров — буквенные в порядке моды, затем числовые по
   * возрастанию). Каталог локального режима маленький, поэтому проход
   * по массиву в памяти — нормально, в отличие от Api-режима, где это
   * был бы отдельный SQL-запрос.
   */
  async getCatalogFacets(): Promise<ProductFacets> {
    const active = this.getAll().filter(p => p.status === 'active')

    const brands = Array.from(new Set(active.map(p => p.brand))).sort()

    const colorMap = new Map<string, string>()
    for (const p of active) {
      for (const v of p.variants) {
        if (v.isActive && !colorMap.has(v.colorName)) colorMap.set(v.colorName, v.colorHex)
      }
    }
    const colors: ColorFacet[] = Array.from(colorMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, hex]) => ({ name, hex }))

    const sizeSet = new Set<string>()
    for (const p of active) {
      for (const v of p.variants) {
        if (v.isActive) sizeSet.add(v.size)
      }
    }
    const sizes = sortFacetSizes(Array.from(sizeSet))

    return { brands, colors, sizes }
  }

  /**
   * 2026-08-11: "также покупают с этим" в `local`-режиме (офлайн-демо)
   * всегда пусто — это НАСТОЯЩАЯ аналитика по истории заказов (см.
   * докстринг в IProductRepository.ts), а не что-то, что можно правдоподобно
   * подделать по локальным demo-данным без реальных заказов за спиной.
   * Честная пустая секция лучше, чем притворство.
   */
  async getAlsoBought(): Promise<ProductSummaryDTO[]> {
    return []
  }

  async findById(id: string): Promise<Product | null> {
    return this.getAll().find(p => p.id === id) ?? null
  }

  async findBySlug(slug: string): Promise<Product | null> {
    return this.getAll().find(p => p.slug === slug) ?? null
  }

  async create(input: ProductCreateInput): Promise<Product> {
    const products = this.getAll()
    const id = generateId('prod')
    const now = nowIso()

    const ruName = input.translations.find(t => t.locale === 'ru')?.fields.name ?? 'product'
    const baseSlug = input.slug || slugify(ruName)
    let slug = baseSlug
    let suffix = 1
    while (products.some(p => p.slug === slug)) {
      slug = `${baseSlug}-${suffix++}`
    }

    const variants = buildVariants(id, input.brand, input.variants, input.translations)
    // Привязываем variantId к фото варианта постфактум, т.к. id варианта генерируется внутри buildVariants
    variants.forEach(v => v.images.forEach(img => { (img as ProductImage).variantId = v.id }))

    const product: Product = {
      id,
      slug,
      categoryId: input.categoryId,
      brand: input.brand,
      basePrice: input.basePrice,
      status: input.status,
      isNew: input.isNew,
      isTrending: false,
      isFeatured: input.isFeatured,
      season: input.season,
      translations: input.translations,
      seo: input.seo,
      images: input.images.map((img, idx) => ({
        id: generateId('img'),
        productId: id,
        variantId: null,
        url: img.url,
        altTranslations: buildAltTranslations(img.alt, input.translations),
        order: idx,
        isPrimary: idx === 0,
        createdAt: now,
        updatedAt: now,
      })),
      variants,
      tags: [input.brand.toLowerCase()],
      createdAt: now,
      updatedAt: now,
    }

    this.saveAll([product, ...products])
    return product
  }

  async update(id: string, input: ProductUpdateInput): Promise<Product> {
    const products = this.getAll()
    const idx = products.findIndex(p => p.id === id)
    if (idx === -1) throw new Error(`Product ${id} not found`)

    const existing = products[idx]
    const now = nowIso()
    const translations = input.translations ?? existing.translations

    let variants = existing.variants
    if (input.variants) {
      variants = buildVariants(id, input.brand ?? existing.brand, input.variants, translations)
      variants.forEach(v => v.images.forEach(img => { (img as ProductImage).variantId = v.id }))
    }

    const updated: Product = {
      ...existing,
      ...input,
      images: input.images
        ? input.images.map((img, i) => ({
            id: generateId('img'), productId: id, variantId: null,
            url: img.url, altTranslations: buildAltTranslations(img.alt, translations),
            order: i, isPrimary: i === 0, createdAt: now, updatedAt: now,
          }))
        : existing.images,
      variants,
      translations,
      seo: input.seo ?? existing.seo,
      updatedAt: now,
    }

    products[idx] = updated
    this.saveAll(products)
    return updated
  }

  async delete(id: string): Promise<void> {
    this.saveAll(this.getAll().filter(p => p.id !== id))
  }

  async duplicate(id: string): Promise<Product> {
    const products = this.getAll()
    const original = products.find(p => p.id === id)
    if (!original) throw new Error(`Product ${id} not found`)

    const now = nowIso()
    const newId = generateId('prod')
    const copy: Product = {
      ...original,
      id: newId,
      slug: `${original.slug}-copy-${Date.now()}`,
      status: 'draft',
      translations: original.translations.map(t => ({
        ...t,
        fields: { ...t.fields, name: `${t.fields.name} (копия)` },
      })),
      variants: original.variants.map(v => ({ ...v, id: generateId('var'), productId: newId })),
      images: original.images.map(img => ({ ...img, id: generateId('img'), productId: newId })),
      createdAt: now,
      updatedAt: now,
    }

    this.saveAll([copy, ...products])
    return copy
  }

  async adjustVariantStock(productId: string, variantId: string, newStock: number): Promise<Product> {
    const products = this.getAll()
    const idx = products.findIndex(p => p.id === productId)
    if (idx === -1) throw new Error(`Product ${productId} not found`)

    const product = products[idx]
    const variantIdx = product.variants.findIndex(v => v.id === variantId)
    if (variantIdx === -1) throw new Error(`Variant ${variantId} not found`)

    const stock = Math.max(0, newStock)
    const availability = stock === 0 ? 'out_of_stock' : stock <= 3 ? 'low_stock' : 'in_stock'

    const updatedVariants = [...product.variants]
    updatedVariants[variantIdx] = { ...updatedVariants[variantIdx], stock, availability, updatedAt: nowIso() }

    const updated: Product = { ...product, variants: updatedVariants, updatedAt: nowIso() }
    products[idx] = updated
    this.saveAll(products)
    return updated
  }
}
