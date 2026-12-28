import type { EntityId, Locale, Product } from '@/core/domain'
import { getProductRepository, getCategoryRepository } from '@/core/repositories/RepositoryFactory'
import type { ProductCreateInput, ProductUpdateInput, ProductFilters, ProductPage, ProductFacets } from '@/core/repositories/interfaces'
import { toProductDTO, toProductSummaryDTO } from '@/core/dto/mappers/productMapper'
import type { ProductDTO, ProductSummaryDTO } from '@/core/dto/ProductDTO'

/**
 * Бизнес-логика товаров. Компоненты НЕ обращаются к репозиторию напрямую —
 * только через этот сервис (или через hooks/useProducts.ts, который сам
 * вызывает этот сервис). Здесь живёт всё, что раньше было бы "размазано"
 * по Zustand-стору: фильтрация, поиск категории для DTO, агрегация остатков.
 */
class ProductServiceClass {
  async list(locale: Locale): Promise<ProductSummaryDTO[]> {
    const products = await getProductRepository().findAll()
    return products
      .filter(p => p.status === 'active')
      .map(p => toProductSummaryDTO(p, locale))
  }

  /**
   * Реальные бренды/цвета/размеры каталога (2026-07, фаза 1 п.5 бэклога) —
   * для фильтров каталога и бегущей строки брендов на главной. Раньше оба
   * места были захардкожены demo-списком (включавшим тестовые бренды
   * вроде ZARA/H&M — см. `lib/data.ts`), не имевшим отношения к реальным
   * товарам. Тонкая делегация — вся агрегация в репозитории.
   */
  async getCatalogFacets(): Promise<ProductFacets> {
    return getProductRepository().getCatalogFacets()
  }

  /**
   * Волна 2 интеграции (2026-07): раньше грузила ВЕСЬ каталог через
   * findAll() и фильтровала в памяти сервиса — при 100k товаров это
   * означало 1000 последовательных запросов на каждое открытие каталога
   * (см. IProductRepository.findPage). Теперь просто делегирует в
   * репозиторий, который сам решает, как получить нужную страницу —
   * одним запросом к `GET /products` в api-режиме, в памяти — в
   * локальном (офлайн-демо, маленький каталог).
   */
  async listFiltered(
    locale: Locale,
    filters: ProductFilters,
    page = 1,
    pageSize = 24
  ): Promise<ProductPage<ProductSummaryDTO>> {
    return getProductRepository().findPage({ locale, page, pageSize, ...filters })
  }

  async getBySlug(slug: string, locale: Locale): Promise<ProductDTO | null> {
    const product = await getProductRepository().findBySlug(slug)
    if (!product || product.status !== 'active') return null
    const category = await getCategoryRepository().findById(product.categoryId)
    if (!category) return null
    return toProductDTO(product, category, locale)
  }

  async getRelated(product: ProductDTO, locale: Locale, limit = 4): Promise<ProductSummaryDTO[]> {
    const products = await getProductRepository().findAll()
    return products
      .filter(p => p.categoryId === product.categoryId && p.id !== product.id && p.status === 'active')
      .slice(0, limit)
      .map(p => toProductSummaryDTO(p, locale))
  }

  /**
   * 2026-08-11, "также покупают с этим" (НАСТОЯЩАЯ версия на истории
   * заказов, по запросу владельца) — не путать с getRelated выше (та же
   * категория, ничего общего с реальными совместными покупками).
   * Backend сам резолвит locale/агрегацию, тонкая делегация в репозиторий.
   */
  async getAlsoBought(productId: EntityId, locale: Locale, limit = 4): Promise<ProductSummaryDTO[]> {
    return getProductRepository().getAlsoBought(productId, locale, limit)
  }

  /** Получить товары по списку id — используется для избранного. */
  async getByIds(ids: EntityId[], locale: Locale): Promise<ProductSummaryDTO[]> {
    // 05.11.2026: раньше выгружался ВЕСЬ каталог (`/products/full` со всеми переводами, вариантами и фото) — и даже при
    // пустом списке. Теперь пустой список — без запросов, непустой — один запрос только за нужными товарами
    // (не больше 100 — предел страницы на backend; в избранном и «недавно смотрели» больше не бывает).
    if (ids.length === 0) return []
    const page = await getProductRepository().findPage({ locale, ids: ids.slice(0, 100), page: 1, pageSize: 100 })
    return page.items
  }

  async create(input: ProductCreateInput): Promise<Product> {
    return getProductRepository().create(input)
  }

  async update(id: EntityId, input: ProductUpdateInput): Promise<Product> {
    return getProductRepository().update(id, input)
  }

  async remove(id: EntityId): Promise<void> {
    return getProductRepository().delete(id)
  }

  async duplicate(id: EntityId): Promise<Product> {
    return getProductRepository().duplicate(id)
  }

  async adjustVariantStock(productId: EntityId, variantId: EntityId, newStock: number): Promise<Product> {
    return getProductRepository().adjustVariantStock(productId, variantId, newStock)
  }

  /** Все товары как Domain-модель — нужно только для админки (таблица товаров видит все статусы). */
  async listAllForAdmin(): Promise<Product[]> {
    return getProductRepository().findAll()
  }
}

export const ProductService = new ProductServiceClass()
