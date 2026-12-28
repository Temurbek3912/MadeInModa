import type { BaseEntity, EntityId, Translation, ProductTranslationFields, SeoTranslation, Locale } from './shared/primitives'
import { DEFAULT_LOCALE } from './shared/primitives'

export type ProductStatus = 'active' | 'draft' | 'archived'
export type Season = 'spring' | 'summer' | 'autumn' | 'winter' | 'all'

/**
 * Зеркало `get_previous_season()` из
 * `backend/app/services/product_service.py` — 2026-08-11, фаза "сезоны".
 * Порядок ротации для fallback, когда в активном сезоне не хватает
 * товаров для сезонной подборки/похожих товаров: если зимних мало,
 * добираем ОСЕННИМИ (предыдущий сезон в цикле), а не следующим по
 * календарю и не пустой секцией. Единственное место на фронте, где задан
 * этот порядок — меняете здесь, проверьте и backend-версию.
 */
export function getPreviousSeason(season: Exclude<Season, 'all'>): Exclude<Season, 'all'> {
  const rotation: Record<Exclude<Season, 'all'>, Exclude<Season, 'all'>> = {
    winter: 'autumn',
    autumn: 'summer',
    summer: 'spring',
    spring: 'winter',
  }
  return rotation[season]
}

export interface ImageAltFields {
  alt: string
}

/**
 * Зеркалит `ImageSrcsetEntry` на backend (`app/schemas/image.py`) — заранее
 * сгенерированные при загрузке уменьшенные версии (400/800/1200px, JPEG+WebP).
 * Необязательное поле: у seed/demo-изображений (офлайн-режим) его нет —
 * компоненты должны падать обратно на плоский `url`, а не требовать srcset.
 */
export interface ImageSrcsetEntry {
  width: number
  url: string
  urlWebp: string
}

/**
 * Изображение товара или конкретного варианта.
 * variantId === null  → общее фото товара (показывается, если у варианта своих фото нет)
 * variantId !== null  → фото привязано к конкретному цвету/размеру (напр. чёрный вариант)
 *
 * Само изображение (url) ОДНО физически — оно не клонируется на каждый язык.
 * Переводится только alt-текст (важно для SEO и accessibility на каждой локали),
 * поэтому altTranslations — массив Translation<T>, как у остальных переводимых полей,
 * а не плоская строка и не отдельная картинка на каждый язык.
 */
export interface ProductImage extends BaseEntity {
  productId: EntityId
  variantId: EntityId | null
  url: string
  altTranslations: Translation<ImageAltFields>[]
  order: number
  isPrimary: boolean
  srcset?: ImageSrcsetEntry[]
}

/**
 * 16.10.2026: функция сознательно терпима к ОБЕИМ формам записи перевода —
 * `{locale, fields:{alt}}` (domain-форма) и плоской `{locale, alt}` (так её
 * отдаёт backend в `ProductImageFullDTO.altTranslations`). Основная
 * нормализация живёт на границе репозитория (`ApiProductRepository`), но
 * эта функция вызывается из витрины, админки и мапперов, и ОДНО
 * необработанное `undefined.alt` здесь превращается в HTTP 500 всей
 * страницы товара (React error #441 в проде) — слишком дорогая цена за
 * предположение о форме данных, пришедших по сети. Поэтому — второй рубеж.
 */
type AltLike = { locale: Locale; fields?: { alt?: string }; alt?: string }

function altOf(t: AltLike | undefined): string | undefined {
  return t?.fields?.alt ?? t?.alt
}

export function resolveImageAlt(image: ProductImage, locale: Locale, fallback: Locale = DEFAULT_LOCALE): string {
  const list = (image.altTranslations ?? []) as unknown as AltLike[]
  return altOf(list.find(t => t.locale === locale)) ?? altOf(list.find(t => t.locale === fallback)) ?? ''
}

export type VariantAvailability = 'in_stock' | 'low_stock' | 'out_of_stock'

/**
 * Один вариант товара = одна точка сетки размер × цвет.
 * У варианта СВОЯ цена, СВОЙ остаток, СВОЙ SKU, СВОИ фото и СВОЙ статус наличия —
 * это позволяет, например, продавать чёрный вариант со скидкой, а белый — по полной цене.
 */
export interface ProductVariant extends BaseEntity {
  productId: EntityId
  size: string                     // 'XS' | 'S' | ... | '36' | 'ONE SIZE' — не enum, т.к. размерные сетки разные (одежда/обувь)
  colorName: string                // человекочитаемое имя, напр. "Чёрный"
  colorHex: string                 // '#1A1A1A' — для цветового свотча в UI
  sku: string                      // уникален в рамках всего каталога, авто-генерируется, редактируется вручную
  price: number                    // переопределяет Product.basePrice, если задано
  compareAtPrice?: number          // "цена до скидки" на уровне варианта
  stock: number                    // суммарный остаток варианта (детализация по складам — Inventory)
  availability: VariantAvailability
  images: ProductImage[]           // собственные фото варианта (если пусто — используются фото товара)
  isActive: boolean                // позволяет скрыть один вариант без удаления (напр. сняли цвет с продажи)
}

export interface Product extends BaseEntity {
  slug: string                                // генерируется автоматически из name[defaultLocale], редактируется вручную
  categoryId: EntityId
  /**
   * 2026-08-02: backend уже возвращает categoryName/categorySlug в каждом
   * товаре (см. ProductDTO.category_name/category_slug) — раньше здесь не
   * были объявлены вовсе. Опциональные (не обязательные), чтобы не трогать
   * все места, которые собирают Product вручную (LocalProductRepository,
   * seedData.ts, форма создания товара в админке) — там их можно не знать.
   */
  categoryName?: string
  categorySlug?: string
  brand: string
  basePrice: number                           // цена по умолчанию, если у варианта своя не задана
  status: ProductStatus
  isNew: boolean
  isTrending: boolean
  isFeatured: boolean
  season: Season
  translations: Translation<ProductTranslationFields>[]
  seo: SeoTranslation[]
  variants: ProductVariant[]
  images: ProductImage[]                       // общие фото товара (variantId === null)
  tags: string[]
}

/** Утилита: достаёт перевод на нужную локаль с фолбэком на DEFAULT_LOCALE. */
export function resolveProductTranslation(
  product: Product,
  locale: import('./shared/primitives').Locale,
  fallback: import('./shared/primitives').Locale
): ProductTranslationFields {
  const exact = product.translations.find(t => t.locale === locale)
  if (exact) return exact.fields
  const fallbackTranslation = product.translations.find(t => t.locale === fallback)
  return fallbackTranslation?.fields ?? { name: '', description: '', composition: '', careInstructions: '' }
}

/** Агрегирует остаток товара по всем активным вариантам. */
export function getTotalStock(product: Product): number {
  return product.variants.filter(v => v.isActive).reduce((sum, v) => sum + v.stock, 0)
}

/** Возвращает уникальные размеры/цвета для построения сетки выбора на странице товара. */
export function getAvailableSizes(product: Product): string[] {
  return [...new Set(product.variants.filter(v => v.isActive).map(v => v.size))]
}

export function getAvailableColors(product: Product): { name: string; hex: string }[] {
  const seen = new Map<string, string>()
  for (const v of product.variants.filter(x => x.isActive)) {
    if (!seen.has(v.colorName)) seen.set(v.colorName, v.colorHex)
  }
  return [...seen.entries()].map(([name, hex]) => ({ name, hex }))
}

/** Находит конкретный вариант по выбранным размеру и цвету (сетка размер × цвет). */
export function findVariant(product: Product, size: string, colorName: string): ProductVariant | undefined {
  return product.variants.find(v => v.size === size && v.colorName === colorName && v.isActive)
}
