import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import CatalogView from '@/components/catalog/CatalogView'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Скидки — Made in Moda', description: 'Товары со скидкой в Made in Moda. Выгодные цены на женскую одежду, обувь и аксессуары.' },
  uz: { title: 'Chegirmalar — Made in Moda', description: "Made in Moda'da chegirmali mahsulotlar." },
  en: { title: 'Sale — Made in Moda', description: 'Discounted women\'s fashion items at Made in Moda.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/sale'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function SalePage() {
  return (
    <CatalogView
      presetFilters={{ isSale: true }}
      pageTitle="Скидки"
      pageSubtitle="Товары со специальной ценой"
    />
  )
}
