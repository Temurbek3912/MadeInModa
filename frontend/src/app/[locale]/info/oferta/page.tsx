import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import OfertaPageClient from './OfertaPageClient'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Публичная оферта — Made in Moda', description: 'Условия договора розничной купли-продажи товаров на сайте Made in Moda.' },
  uz: { title: 'Ommaviy oferta — Made in Moda', description: 'Made in Moda saytida tovarlarni chakana sotib olish shartnomasi shartlari.' },
  en: { title: 'Public Offer — Made in Moda', description: 'Terms of the retail sale contract on the Made in Moda website.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/info/oferta'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function OfertaPage() {
  return <OfertaPageClient />
}
