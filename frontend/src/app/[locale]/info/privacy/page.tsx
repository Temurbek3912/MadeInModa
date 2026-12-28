import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import PrivacyPageClient from './PrivacyPageClient'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'Политика конфиденциальности — Made in Moda', description: 'Какие данные собирает Made in Moda, как их использует и как с нами связаться по вопросам данных.' },
  uz: { title: 'Maxfiylik siyosati — Made in Moda', description: "Made in Moda qanday ma'lumotlarni to'playdi, ulardan qanday foydalanadi." },
  en: { title: 'Privacy Policy — Made in Moda', description: 'What data Made in Moda collects, how it is used, and how to contact us about it.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/info/privacy'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function PrivacyPage() {
  return <PrivacyPageClient />
}
