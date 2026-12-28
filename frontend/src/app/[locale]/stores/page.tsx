import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import StoresPageClient from './StoresPageClient'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Наши магазины — Made in Moda', description: 'Адреса и часы работы магазинов Made in Moda в Фергане. ЦУМ и Т.Центр.' },
  uz: { title: "Do'konlarimiz — Made in Moda", description: "Made in Moda do'konlarining manzillari va ish vaqti, Farg'ona shahrida." },
  en: { title: 'Our Stores — Made in Moda', description: 'Made in Moda store locations and opening hours in Fergana, Uzbekistan.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/stores'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function StoresPage() {
  return <StoresPageClient />
}
