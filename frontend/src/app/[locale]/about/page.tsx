import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import AboutPageClient from './AboutPageClient'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: { title: 'О бренде — Made in Moda', description: 'Made in Moda — женский магазин одежды в Фергане. Наша история, бренды и контакты.' },
  uz: { title: 'Brend haqida — Made in Moda', description: "Made in Moda — Farg'onadagi ayollar kiyim do'koni. Tariximiz, brendlarimiz va aloqalarimiz." },
  en: { title: 'About — Made in Moda', description: 'Made in Moda is a women\'s clothing store in Fergana. Our story, brands and contacts.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = '/about'

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(locale, path), languages: buildAlternateLanguages(path) },
    openGraph: { title, description, url: absoluteUrl(locale, path), type: 'website', locale: toOgLocale(locale), images: DEFAULT_OG_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function AboutPage() {
  return <AboutPageClient />
}
