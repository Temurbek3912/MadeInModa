import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import CatalogView from '@/components/catalog/CatalogView'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Каталог — Made in Moda', description: 'Весь каталог женской одежды Made in Moda: платья, жакеты, джинсы, обувь, сумки и аксессуары. Фергана, Узбекистан.' },
  uz: { title: "Katalog — Made in Moda", description: "Made in Moda ayollar kiyimlari katalogi: ko'ylaklar, jaketlar, jinsilar, poyabzal, sumkalar va aksessuarlar." },
  en: { title: 'Catalog — Made in Moda', description: 'The full Made in Moda women\'s fashion catalog: dresses, jackets, jeans, shoes, bags and accessories.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/catalog'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function CatalogPage() {
  return <CatalogView />
}
