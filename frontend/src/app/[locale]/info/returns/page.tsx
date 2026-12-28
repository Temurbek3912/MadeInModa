import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import ReturnsPageClient from './ReturnsPageClient'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Возврат и обмен — Made in Moda', description: 'Условия возврата и обмена товара в Made in Moda.' },
  uz: { title: 'Qaytarish va almashtirish — Made in Moda', description: "Made in Moda'da mahsulotni qaytarish va almashtirish shartlari." },
  en: { title: 'Returns & Exchanges — Made in Moda', description: 'Return and exchange policy for Made in Moda orders.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/info/returns'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function ReturnsPage() {
  return <ReturnsPageClient />
}
