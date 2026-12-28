import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import DeliveryPageClient from './DeliveryPageClient'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Доставка — Made in Moda', description: 'Условия доставки заказов Made in Moda по Фергане и самовывоза из магазинов.' },
  uz: { title: 'Yetkazib berish — Made in Moda', description: "Made in Moda buyurtmalarini Farg'ona bo'ylab yetkazib berish va do'kondan olib ketish shartlari." },
  en: { title: 'Delivery — Made in Moda', description: 'Delivery and in-store pickup options for Made in Moda orders in Fergana.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/info/delivery'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function DeliveryPage() {
  return <DeliveryPageClient />
}
