import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import CatalogView from '@/components/catalog/CatalogView'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Новинки — Made in Moda', description: 'Новые поступления женской одежды в Made in Moda. Свежие коллекции платьев, жакетов и аксессуаров.' },
  uz: { title: 'Yangiliklar — Made in Moda', description: "Made in Moda'da ayollar kiyimlarining yangi kelishlari." },
  en: { title: 'New Arrivals — Made in Moda', description: 'The latest women\'s fashion arrivals at Made in Moda.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/new'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function NewArrivalsPage() {
  return (
    <CatalogView
      presetFilters={{ isNew: true }}
      pageTitle="Новые поступления"
      pageSubtitle="Только что добавленные товары"
    />
  )
}
