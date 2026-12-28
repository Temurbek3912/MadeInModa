/**
 * Shared domain primitives.
 * Эти типы переиспользуются во всех domain-моделях.
 * Никаких UI-зависимостей — чистый TypeScript.
 */

/** Поддерживаемые локали. URL-префикс соответствует этому значению. */
export type Locale = 'ru' | 'uz' | 'en'

export const SUPPORTED_LOCALES: readonly Locale[] = ['ru', 'uz', 'en'] as const
export const DEFAULT_LOCALE: Locale = 'ru'

/**
 * Перевод сущности на конкретный язык.
 * Каждая переводимая модель (Product, Category) хранит массив Translation<T>,
 * а не плоские поля name_ru/name_uz/name_en — это соответствует тому,
 * как будет устроена таблица *_translations в PostgreSQL.
 */
export interface Translation<TFields> {
  locale: Locale
  fields: TFields
}

export interface ProductTranslationFields {
  name: string
  description: string
  /**
   * 2026-07, фаза 1 п.6 бэклога: раньше состав ткани/уход были одним
   * захардкоженным текстом на ВСЕ товары (ProductPageClient.tsx) — теперь
   * реальные per-товар, per-локаль данные. По умолчанию '' — как и
   * description, ни один из ~10 000 существующих товаров пока не заполнен.
   */
  composition: string
  careInstructions: string
}

export interface CategoryTranslationFields {
  name: string
  description?: string
}

/** Денежная сумма. Всегда в минимальных единицах валюты избегаем — UZS не имеет дробной части, поэтому целое число. */
export interface Money {
  amount: number
  currency: 'UZS'
}

/** SEO-метаданные, которые есть у Product и Category. Переводимы как и остальной контент. */
export interface SeoMetaFields {
  metaTitle: string
  metaDescription: string
  keywords?: string[]
  /** Абсолютный URL канонической страницы для этой локали, напр. https://madeinmoda.uz/ru/product/slug */
  canonical?: string
  ogImage?: string
}

export type SeoTranslation = Translation<SeoMetaFields>

/** Унифицированный идентификатор — готов под UUID/cuid из Postgres. */
export type EntityId = string

/** Базовые поля, которые есть у каждой persisted-сущности. */
export interface BaseEntity {
  id: EntityId
  createdAt: string  // ISO 8601
  updatedAt: string
}
