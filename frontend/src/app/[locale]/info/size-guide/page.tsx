import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import SizeGuidePageClient from './SizeGuidePageClient'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Таблица размеров — Made in Moda', description: 'Таблица соответствия размеров одежды и обуви: RU, EU, международные размеры.' },
  uz: { title: "O'lcham jadvali — Made in Moda", description: "Kiyim va poyabzal o'lchamlari jadvali: RU, EU, xalqaro o'lchamlar." },
  en: { title: 'Size Guide — Made in Moda', description: 'Clothing and shoe size conversion chart: RU, EU, international sizes.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/info/size-guide'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function SizeGuidePage() {
  return <SizeGuidePageClient />
}
