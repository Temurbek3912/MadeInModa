import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { Locale } from '@/core/domain'
import { CategoryService, ProductService } from '@/core/services'
import type { ProductSummaryDTO } from '@/core/dto/ProductDTO'
import { buildAlternateLanguages, absoluteUrl, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import { categoryJsonLd, breadcrumbJsonLd, jsonLdScript } from '@/lib/seo/jsonLd'
import CategoryPageClient from './CategoryPageClient'

interface Props {
  params: Promise<{ locale: string; category: string }>
}

async function getCategoryForLocale(slug: string, locale: Locale) {
  const categories = await CategoryService.list(locale)
  return categories.find(c => c.slug === slug) ?? null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam, category: categorySlug } = await params
  const locale = localeParam as Locale
  const category = await getCategoryForLocale(categorySlug, locale)

  if (!category) {
    return { title: 'Категория не найдена' }
  }

  const path = `/catalog/${categorySlug}`
  const title = category.name
  const socialTitle = `${title} — Made in Moda`
  const description = category.description || `${category.name} в Фергане. ${category.productCount}+ товаров от ведущих брендов.`

  return {
    title,
    description,
    alternates: {
      canonical: absoluteUrl(locale, path),
      languages: buildAlternateLanguages(path),
    },
    openGraph: {
      title: socialTitle,
      description,
      url: absoluteUrl(locale, path),
      type: 'website',
      locale: toOgLocale(locale),
      images: DEFAULT_OG_IMAGES,
    },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [DEFAULT_OG_IMAGE] },
  }
}

// 29.08.2026: ИСПРАВЛЕНО ПОВТОРНО — тот же класс проблемы и тот же
// официально задокументированный фикс, что и в product/[slug]/page.tsx
// (см. развёрнутый комментарий там). try/catch в generateStaticParams не
// спасал сборку — Next.js всё равно мог выполнить generateMetadata на
// этапе "Collecting page data" независимо от пустого списка параметров.
// `dynamic = 'force-dynamic'` полностью выводит маршрут из pipeline
// статической генерации — правильный механизм, не костыль.
export const dynamic = 'force-dynamic'

export default async function CategoryPage({ params }: Props) {
  const { locale: localeParam, category: categorySlug } = await params
  const locale = localeParam as Locale
  const category = await getCategoryForLocale(categorySlug, locale)

  if (!category) notFound()

  // Нужны только первые 20 URL для JSON-LD ItemList ниже — запрашиваем сразу
  // одну небольшую страницу вместо всего каталога категории (volна 2 интеграции, 2026-07).
  const { items: products } = await ProductService.listFiltered(locale, { categorySlug }, 1, 20)
  const productUrls = products.map((p: ProductSummaryDTO) => absoluteUrl(locale, `/product/${p.slug}`))

  const breadcrumb = breadcrumbJsonLd([
    { name: locale === 'ru' ? 'Главная' : locale === 'uz' ? 'Bosh sahifa' : 'Home', url: absoluteUrl(locale) },
    { name: category.name, url: absoluteUrl(locale, `/catalog/${categorySlug}`) },
  ])

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(categoryJsonLd(category, locale, productUrls)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumb) }}
      />
      <CategoryPageClient categorySlug={categorySlug} categoryName={category.name} />
    </>
  )
}
