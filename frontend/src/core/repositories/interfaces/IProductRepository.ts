import type { Product, EntityId, Locale, Season } from '@/core/domain'
import type { ProductSummaryDTO } from '@/core/dto/ProductDTO'

/**
 * Фильтры каталога — то же самое, что понимает `GET /products` на backend
 * (`app/api/v1/routers/products.py`): `category` (slug), `brand`/`size`/`color`
 * (множественный выбор), `in_stock_only`, `is_new`, `is_sale`, `sort`, `q`
 * (полнотекстовый поиск). Один и тот же тип используется и в `useProducts`
 * (UI-фильтры), и в `ApiProductRepository.findPage` (прямой проброс в query
 * string) — так фильтр не расходится между слоями.
 */
export interface ProductFilters {
  categorySlug?: string
  brands?: string[]
  sizes?: string[]
  colors?: string[]
  inStockOnly?: boolean
  isNew?: boolean
  isSale?: boolean
  /**
   * 2026-08-11: товар с season='all' (актуален круглый год) совместим с
   * ЛЮБЫМ выбранным сезоном фильтра — зеркалит `ProductQuery.season` на
   * backend (см. докстринг там) и фильтрацию в `LocalProductRepository`.
   * `'all'` сюда не передаётся как значение фильтра — "все сезоны" на UI
   * означает "фильтр не применён" (season не задан), а не отдельный выбор.
   */
  season?: Season
  /** Цена в сумах — 2026-07, фаза 3 бэклога, п.10. "Есть хотя бы один вариант в диапазоне" (зеркалит backend). */
  minPrice?: number
  maxPrice?: number
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'popular'
  /**
   * 05.11.2026: только эти товары (избранное, «недавно смотрели») — зеркалит повторяемый параметр `id` на backend.
   * Раньше ради нескольких карточек выгружался ВЕСЬ каталог. Пустой массив = «ничего»; не задан = фильтра нет.
   */
  ids?: string[]
  /** Полнотекстовый поиск — зеркалит `q` на backend. Пока не подключён ни к одному UI-компоненту. */
  search?: string
}

export interface ProductPageQuery extends ProductFilters {
  locale: Locale
  /** 1-indexed, как и на backend. По умолчанию 1. */
  page?: number
  /** Backend ограничивает MAX_PAGE_SIZE = 100 (см. product_service.py) — большее значение backend сам обрежет. */
  pageSize?: number
}

/**
 * Зеркалит `Page[T]`/`PageMeta` на backend (`app/schemas/pagination.py`) —
 * тот же конверт `{items, meta}`, только распакованный в плоский объект
 * для удобства на фронте.
 */
export interface ProductPage<T> {
  items: T[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

/**
 * Зеркалит `ColorFacetDTO`/`ProductFacetsDTO` на backend (`app/schemas/product.py`).
 * Реальные бренды/цвета/размеры среди активных товаров — для фильтров
 * каталога (`CatalogView.tsx`) и бегущей строки брендов на главной
 * (`BrandsSection.tsx`). 2026-07, фаза 1 п.5 бэклога: раньше оба места были
 * захардкожены демо-списком (включавшим тестовые бренды вроде ZARA/H&M).
 */
export interface ColorFacet {
  name: string
  hex: string
}

export interface ProductFacets {
  brands: string[]
  colors: ColorFacet[]
  sizes: string[]
}

export interface ProductCreateInput {
  translations: Product['translations']
  seo: Product['seo']
  brand: string
  categoryId: EntityId
  basePrice: number
  status: Product['status']
  isNew: boolean
  isFeatured: boolean
  season: Product['season']
  /**
   * alt задаётся один раз при загрузке фото (обычно на русском).
   * Repository автоматически разворачивает его в altTranslations на все
   * локали, переиспользуя соответствующий перевод названия товара —
   * так alt-текст не остаётся пустым на узбекском/английском, даже если
   * владелец ввёл подпись только на одном языке.
   */
  images: { url: string; alt: string }[]
  variants: {
    size: string
    colorName: string
    colorHex: string
    price?: number
    compareAtPrice?: number
    stock: number
    images?: { url: string; alt: string }[]
  }[]
  /** Если не задан — сгенерируется из translations[ru].name. Редактируем вручную при необходимости. */
  slug?: string
}

export type ProductUpdateInput = Partial<ProductCreateInput>

/**
 * Контракт хранилища товаров. Не знает, ГДЕ хранятся данные —
 * localStorage сейчас, PostgreSQL через FastAPI потом.
 * Любой компонент/сервис работает только с этим интерфейсом.
 */
export interface IProductRepository {
  findAll(): Promise<Product[]>
  /**
   * Каталог витрины — реальная серверная пагинация/фильтрация/сортировка,
   * без вычитывания всего каталога на клиенте (в отличие от `findAll()`,
   * который остаётся ТОЛЬКО для случаев, где действительно нужен полный
   * список — админ-таблица, sitemap, generateStaticParams; см. эти вызовы).
   * Возвращает уже resolved-на-локаль `ProductSummaryDTO`, а не domain
   * `Product` — ровно то, что нужно витрине, и ровно то, что отдаёт
   * `GET /products` на backend без дополнительного маппинга.
   */
  findPage(query: ProductPageQuery): Promise<ProductPage<ProductSummaryDTO>>
  /**
   * Реальные бренды/цвета/размеры каталога — см. докстринг ProductFacets
   * выше. Лёгкий агрегирующий запрос, не грузит сами товары (как и
   * findPage, не имеет отношения к findAll()).
   */
  getCatalogFacets(): Promise<ProductFacets>

  /**
   * 2026-08-11, "также покупают с этим" (НАСТОЯЩАЯ версия на истории
   * заказов, не переименованное "похожие товары" — см. findPage выше с
   * фильтром categorySlug, это другое). Пустой массив — нормальный исход
   * для товара без достаточной истории совместных покупок, не ошибка;
   * вызывающий компонент просто не рендерит секцию. Возвращает уже
   * ProductSummaryDTO (не Product) — backend сам резолвит locale и
   * агрегацию, как и у getCatalogFacets выше, повторного маппинга на
   * фронте не требуется.
   */
  getAlsoBought(productId: EntityId, locale: Locale, limit?: number): Promise<ProductSummaryDTO[]>
  findById(id: EntityId): Promise<Product | null>
  findBySlug(slug: string): Promise<Product | null>
  create(input: ProductCreateInput): Promise<Product>
  update(id: EntityId, input: ProductUpdateInput): Promise<Product>
  delete(id: EntityId): Promise<void>
  duplicate(id: EntityId): Promise<Product>
  /** Точечно меняет остаток ОДНОГО варианта — не пересобирает SKU/фото остальных вариантов. */
  adjustVariantStock(productId: EntityId, variantId: EntityId, newStock: number): Promise<Product>
}
