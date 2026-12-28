import type { Metadata } from 'next'
import { type Locale } from '@/core/domain'
import { absoluteUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import { organizationJsonLd, jsonLdScript } from '@/lib/seo/jsonLd'
import HomePageClient from './HomePageClient'

interface Props {
  params: Promise<{ locale: string }>
}

const TITLES: Record<Locale, { title: string; description: string }> = {
  ru: {
    title: 'Made in Moda — Женская мода в Фергане',
    description: 'Made in Moda — премиальная женская одежда в Фергане. Платья, жакеты, сумки, обувь и аксессуары. Два магазина в Фергане.',
  },
  uz: {
    title: "Made in Moda — Farg'onada ayollar modasi",
    description: "Made in Moda — Farg'onada premium ayollar kiyimi. Ko'ylaklar, jaketlar, sumkalar, poyabzal va aksessuarlar. Farg'onada ikkita do'kon.",
  },
  en: {
    title: 'Made in Moda — Women\'s Fashion in Fergana',
    description: 'Made in Moda — premium women\'s clothing in Fergana, Uzbekistan. Dresses, jackets, bags, shoes and accessories. Two stores in Fergana.',
  },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam } = await params
  const locale = localeParam as Locale
  const { title, description } = TITLES[locale] ?? TITLES.ru
  const path = ''

  return {
    title,
    description,
    alternates: {
      canonical: absoluteUrl(locale, path),
      languages: buildAlternateLanguages(path),
    },
    openGraph: {
      title,
      description,
      url: absoluteUrl(locale, path),
      type: 'website',
      locale: toOgLocale(locale),
      siteName: 'Made in Moda',
      images: DEFAULT_OG_IMAGES,
    },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(organizationJsonLd()) }}
      />
      <HomePageClient />
    </>
  )
}
