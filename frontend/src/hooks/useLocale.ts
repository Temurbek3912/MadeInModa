'use client'
import { useParams } from 'next/navigation'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from '@/core/domain'

/**
 * Locale теперь определяется URL-сегментом /[locale]/..., а не Zustand-стейтом.
 * Это единственный источник истины для текущего языка страницы —
 * соответствует требованию "каждый язык — собственные страницы, отдельная индексация".
 *
 * useUIStore.locale больше не существует: язык нельзя "переключить" без
 * навигации на другой URL, что и есть правильное SEO-поведение.
 */
export function useLocale(): Locale {
  const params = useParams()
  const raw = params?.locale
  const value = Array.isArray(raw) ? raw[0] : raw

  if (value && SUPPORTED_LOCALES.includes(value as Locale)) {
    return value as Locale
  }
  return DEFAULT_LOCALE
}
