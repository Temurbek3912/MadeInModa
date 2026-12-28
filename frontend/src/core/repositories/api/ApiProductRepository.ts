import type { Product, ProductImage, Locale } from '@/core/domain'
import type {
  IProductRepository,
  ProductCreateInput,
  ProductUpdateInput,
  ProductPage,
  ProductPageQuery,
  ProductFacets,
} from '@/core/repositories/interfaces/IProductRepository'
import type { ProductSummaryDTO } from '@/core/dto/ProductDTO'
import { httpClient } from './httpClient'

/**
 * Реализация `IProductRepository` поверх FastAPI backend.
 *
 * Backend отдаёт ДВА разных представления товара (см. app/schemas/product.py):
 * - `ProductDTO`/`ProductSummaryDTO` — resolved на одну локаль, для витрины
 *   (`GET /products`, `GET /products/{slug}`).
 * - `ProductFullDTO` — ВСЕ переводы сразу (`translations`/`seo` — массивы
 *   `{locale, fields}}`, как и ждёт domain-тип `Product` этого репозитория).
 *   Именно её используют методы ниже — интерфейс `IProductRepository`
 *   работает с полным мультиязычным `Product`, а не с одной локалью
 *   (локаль резолвится уже на фронте, в `toProductDTO`).
 *
 * `create`/`update`/`duplicate`/`adjustVariantStock` на backend возвращают
 * `ProductDTO` (одну локаль) — после записи репозиторий дозапрашивает
 * `/full`, чтобы вернуть вызывающему коду полный `Product`, как того
 * требует интерфейс. Один лишний round-trip на запись, но корректно.
 */

/**
 * 16.10.2026 — НАЙДЕНА НАСТОЯЩАЯ причина "страница товара падает" (React
 * error #441) и "демо-товары не кликаются" в режиме с реальным backend.
 * Ошибка #441 — это "error in the Server Components render", а не
 * клиентский throw от `next/image`, как предполагалось 10.10/14.10.
 *
 * Backend отдаёт подписи к фото (`ProductImageFullDTO.altTranslations`) в
 * виде `{locale, alt}` — плоско, тогда как ВСЕ остальные переводы товара
 * (`translations`, `seo`) приходят как `{locale, fields:{...}}`, и именно
 * такую форму ждёт domain-тип `Translation<ImageAltFields>` и
 * `resolveImageAlt()`. Несовпадение формы: `exact.fields.alt` → TypeError
 * "Cannot read properties of undefined (reading 'alt')" на СЕРВЕРЕ, в
 * `ProductService.getBySlug` → generateMetadata и сама страница → HTTP 500
 * для КАЖДОГО товара с фото из backend, включая демо (см. CLAUDE.md).
 * Воспроизведено вживую против настоящего backend + Postgres.
 *
 * Приводим к domain-форме на границе репозитория, в ОДНОМ месте, а не
 * правим backend-контракт (им пользуются админка и тесты). Идемпотентно:
 * если `fields` уже есть — не трогает.
 */
type RawAltTranslation = { locale: Locale; alt?: string; fields?: { alt: string } }

function normalizeImage(img: ProductImage): ProductImage {
  const raw = (img.altTranslations ?? []) as unknown as RawAltTranslation[]
  return {
    ...img,
    altTranslations: raw.map(t =>
      t.fields ? { locale: t.locale, fields: t.fields } : { locale: t.locale, fields: { alt: t.alt ?? '' } }
    ),
  }
}

function normalizeProduct(p: Product): Product {
  return {
    ...p,
    images: (p.images ?? []).map(normalizeImage),
    variants: (p.variants ?? []).map(v => ({ ...v, images: (v.images ?? []).map(normalizeImage) })),
  }
}

async function fetchProduct(path: string, init?: RequestInit): Promise<Product> {
  return normalizeProduct(await httpClient<Product>(path, init))
}

interface PageResponse<T> {
  items: T[]
  meta: { page: number; pageSize: number; totalItems: number; totalPages: number }
}

// Backend admin-эндпоинты пагинированы (волна 1 backend: раньше find_all()
// грузил всю таблицу разом — тот же анти-паттерн, который findAll() здесь
// воспроизвёл бы на фронте, если бы не пролистывал страницы). 100 —
// максимально допустимый page_size у /products/full.
const FULL_LIST_PAGE_SIZE = 100

export class ApiProductRepository implements IProductRepository {
  async findAll(): Promise<Product[]> {
    const all: Product[] = []
    let page = 1
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const res = await httpClient<PageResponse<Product>>(
        `/products/full?page=${page}&pageSize=${FULL_LIST_PAGE_SIZE}`
      )
      all.push(...res.items.map(normalizeProduct))
      if (page >= res.meta.totalPages || res.items.length === 0) break
      page += 1
    }
    return all
  }

  /**
   * Волна 2 интеграции (2026-07): реальная серверная пагинация для витрины —
   * ОДИН запрос к `GET /products` с фильтрами/страницей/сортировкой, без
   * цикла по страницам, в отличие от `findAll()` выше. `GET /products`
   * уже resolved на конкретную локаль и уже считает агрегаты (minPrice,
   * colorSwatches, ...) на backend — поэтому здесь просто пробрасываем
   * ответ как есть, без похода через `productMapper` (та маппинг-логика
   * нужна только `LocalProductRepository`, у которого на входе domain
   * `Product`, а не готовый `ProductSummaryDTO`).
   */
  async findPage(query: ProductPageQuery): Promise<ProductPage<ProductSummaryDTO>> {
    const params = new URLSearchParams()
    params.set('locale', query.locale)
    if (query.categorySlug) params.set('category', query.categorySlug)
    for (const brand of query.brands ?? []) params.append('brand', brand)
    for (const size of query.sizes ?? []) params.append('size', size)
    for (const color of query.colors ?? []) params.append('color', color)
    if (query.inStockOnly) params.set('in_stock_only', 'true')
    // Повторяемый параметр `id`; пустой массив — нужен ответ «ничего», а не «весь каталог» (решает сервис, см. getByIds).
    for (const id of query.ids ?? []) params.append('id', id)
    if (query.isNew) params.set('is_new', 'true')
    if (query.isSale) params.set('is_sale', 'true')
    if (query.season) params.set('season', query.season)
    if (query.minPrice !== undefined) params.set('min_price', String(query.minPrice))
    if (query.maxPrice !== undefined) params.set('max_price', String(query.maxPrice))
    if (query.sort) params.set('sort', query.sort)
    if (query.search) params.set('q', query.search)
    params.set('page', String(query.page ?? 1))
    params.set('page_size', String(query.pageSize ?? 24))

    const res = await httpClient<PageResponse<ProductSummaryDTO>>(`/products?${params.toString()}`)
    return {
      items: res.items,
      page: res.meta.page,
      pageSize: res.meta.pageSize,
      totalItems: res.meta.totalItems,
      totalPages: res.meta.totalPages,
    }
  }

  /** Прямой вызов публичного `GET /products/facets` — см. докстринг ProductFacets. */
  async getCatalogFacets(): Promise<ProductFacets> {
    return httpClient<ProductFacets>('/products/facets')
  }

  async getAlsoBought(productId: string, locale: Locale, limit = 4): Promise<ProductSummaryDTO[]> {
    return httpClient<ProductSummaryDTO[]>(
      `/products/${productId}/also-bought?locale=${locale}&limit=${limit}`
    )
  }

  async findById(id: string): Promise<Product | null> {
    try {
      return await fetchProduct(`/products/${id}/full`)
    } catch (err) {
      if (isNotFound(err)) return null
      throw err
    }
  }

  async findBySlug(slug: string): Promise<Product | null> {
    try {
      return await fetchProduct(`/products/by-slug/${encodeURIComponent(slug)}/full`)
    } catch (err) {
      if (isNotFound(err)) return null
      throw err
    }
  }

  async create(input: ProductCreateInput): Promise<Product> {
    const created = await httpClient<{ id: string }>('/products?locale=ru', {
      method: 'POST',
      body: JSON.stringify(input),
    })
    return await fetchProduct(`/products/${created.id}/full`)
  }

  async update(id: string, input: ProductUpdateInput): Promise<Product> {
    await httpClient<{ id: string }>(`/products/${id}?locale=ru`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
    return await fetchProduct(`/products/${id}/full`)
  }

  async delete(id: string): Promise<void> {
    await httpClient<void>(`/products/${id}`, { method: 'DELETE' })
  }

  async duplicate(id: string): Promise<Product> {
    const duplicated = await httpClient<{ id: string }>(`/products/${id}/duplicate?locale=ru`, {
      method: 'POST',
    })
    return await fetchProduct(`/products/${duplicated.id}/full`)
  }

  async adjustVariantStock(productId: string, variantId: string, newStock: number): Promise<Product> {
    await httpClient<{ id: string }>(`/products/${productId}/variants/${variantId}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ newStock }),
    })
    return await fetchProduct(`/products/${productId}/full`)
  }
}

function isNotFound(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'status' in err && (err as { status: number }).status === 404
}
