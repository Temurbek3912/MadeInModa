import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import PaymentPageClient from './PaymentPageClient'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Оплата — Made in Moda', description: 'Способы оплаты заказа в Made in Moda: наличными и картой при получении.' },
  uz: { title: "To'lov — Made in Moda", description: "Made in Moda'da buyurtmani to'lash usullari: naqd va karta orqali olishda." },
  en: { title: 'Payment — Made in Moda', description: 'How to pay for your order at Made in Moda: cash or card on delivery/pickup.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/info/payment'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function PaymentPage() {
  return <PaymentPageClient />
}
