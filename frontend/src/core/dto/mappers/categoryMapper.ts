import type { Category, Locale } from '@/core/domain'
import { DEFAULT_LOCALE } from '@/core/domain'
import type { CategoryDTO } from '../OrderDTO'

export function toCategoryDTO(category: Category, locale: Locale, productCount: number): CategoryDTO {
  const translation = category.translations.find(t => t.locale === locale)?.fields
    ?? category.translations.find(t => t.locale === DEFAULT_LOCALE)?.fields
    ?? { name: '' }

  return {
    id: category.id,
    slug: category.slug,
    name: translation.name,
    description: translation.description,
    emoji: category.emoji,
    colorFrom: category.colorFrom,
    colorTo: category.colorTo,
    imageUrl: category.imageUrl ?? null,
    productCount,
    order: category.order,
    locale,
  }
}
