import type { BaseEntity, EntityId, Translation, CategoryTranslationFields, SeoTranslation } from './shared/primitives'

export interface Category extends BaseEntity {
  slug: string
  parentId: EntityId | null
  emoji: string
  colorFrom: string
  colorTo: string
  /** Фото вместо иконки (29.10.2026). Путь `/media/…` или http(s)-URL; нет/null — показывается emoji. */
  imageUrl?: string | null
  order: number
  translations: Translation<CategoryTranslationFields>[]
  seo: SeoTranslation[]
}

export function resolveCategoryTranslation(
  category: Category,
  locale: import('./shared/primitives').Locale,
  fallback: import('./shared/primitives').Locale
): CategoryTranslationFields {
  const exact = category.translations.find(t => t.locale === locale)
  if (exact) return exact.fields
  const fallbackTranslation = category.translations.find(t => t.locale === fallback)
  return fallbackTranslation?.fields ?? { name: '' }
}
