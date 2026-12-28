import type { EntityId, Locale, ProductStatus, Season, VariantAvailability, ImageSrcsetEntry } from '@/core/domain'

/**
 * То, что видит UI. Перевод уже разрешён на конкретную локаль —
 * компонент получает готовую строку name, а не массив Translation<T>.
 * Если завтра backend отдаёт JSON в другом виде, меняется только mapper,
 * а не компоненты, которые потребляют ProductDTO.
 */
export interface ProductImageDTO {
  id: EntityId
  url: string
  alt: string
  order: number
  isPrimary: boolean
  /** Пусто в офлайн/демо-режиме (нет реального пайплайна изображений) — компоненты должны падать обратно на url. */
  srcset?: ImageSrcsetEntry[]
}

export interface ProductVariantDTO {
  id: EntityId
  size: string
  colorName: string
  colorHex: string
  sku: string
  price: number
  compareAtPrice?: number
  discountPercent?: number
  stock: number
  availability: VariantAvailability
  images: ProductImageDTO[]
  isActive: boolean
}

export interface ProductDTO {
  id: EntityId
  slug: string
  name: string
  description: string
  /**
   * 2026-07, фаза 1 п.6 бэклога: реальные данные конкретного товара
   * (раньше — один захардкоженный текст на фронте для ВСЕХ товаров).
   * Пустая строка = владелец ещё не заполнил — компонент показывает
   * нейтральный fallback, а не пустоту и не выдумку.
   */
  composition: string
  careInstructions: string
  brand: string
  categoryId: EntityId
  categoryName: string
  categorySlug: string
  basePrice: number
  status: ProductStatus
  isNew: boolean
  isTrending: boolean
  isFeatured: boolean
  season: Season
  images: ProductImageDTO[]
  variants: ProductVariantDTO[]
  totalStock: number
  availableSizes: string[]
  availableColors: { name: string; hex: string }[]
  minPrice: number
  maxCompareAtPrice?: number
  maxDiscountPercent?: number
  createdAt: string
  locale: Locale
}

/** Облегчённая версия для списков/каталога — без полного описания и всех вариантов. */
export interface ProductSummaryDTO {
  id: EntityId
  slug: string
  name: string
  brand: string
  primaryImageUrl: string
  secondaryImageUrl?: string
  minPrice: number
  maxCompareAtPrice?: number
  maxDiscountPercent?: number
  isNew: boolean
  isTrending: boolean
  colorSwatches: string[]
}
