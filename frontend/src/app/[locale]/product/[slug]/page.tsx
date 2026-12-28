import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { Locale } from '@/core/domain'
import { ProductService } from '@/core/services'
import { absoluteUrl, absoluteAssetUrl, buildAlternateLanguages, toOgLocale, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGES } from '@/lib/seo/urls'
import { productJsonLd, breadcrumbJsonLd, jsonLdScript } from '@/lib/seo/jsonLd'
import ProductPageClient from './ProductPageClient'

interface Props {
  params: Promise<{ locale: string; slug: string }>
}

// 31.10.2026: `generateMetadata` и сама страница оба просили товар у backend — два одинаковых
// запроса на каждый показ (плюс третий из браузера, см. `useProduct`). `cache()` держит результат
// в пределах ОДНОГО запроса к странице, поэтому backend теперь опрашивается один раз.
// Между разными посетителями ничего не кэшируется (остаток/цена всегда живые — см. force-dynamic ниже).
const getProduct = cache((slug: string, locale: Locale) => ProductService.getBySlug(slug, locale))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: localeParam, slug } = await params
  const locale = localeParam as Locale
  const product = await getProduct(slug, locale)

  if (!product) {
    return { title: 'Товар не найден' }
  }

  const path = `/product/${slug}`
  // 29.09.2026: раньше это была одна строка с " | Made in Moda" внутри,
  // которая шла и в <title>, И в title-шаблон корневого layout.tsx
  // (`template: '%s | Made in Moda'`) — суффикс приклеивался дважды
  // ("… | Made in Moda | Made in Moda" в заголовке вкладки браузера).
  // og:title/twitter:title НЕ проходят через этот шаблон (он применяется
  // только к <title>), поэтому для них бренд по-прежнему дописывается
  // явно — там повтора не было и не будет.
  const title = `${product.name} — ${product.brand}`
  const socialTitle = `${title} | Made in Moda`
  const description = product.description.slice(0, 160) || `${product.name} от ${product.brand}. Made in Moda — Фергана.`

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
      // 06.11.2026: у товара без фото — логотип магазина вместо пустого превью
      images: product.images[0] ? [{ url: absoluteAssetUrl(product.images[0].url) }] : DEFAULT_OG_IMAGES,
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: product.images[0]?.url ? [absoluteAssetUrl(product.images[0].url)] : [DEFAULT_OG_IMAGE],
    },
  }
}

// 29.08.2026: ИСПРАВЛЕНО ПОВТОРНО — предыдущая версия (try/catch в
// generateStaticParams, возврат []) сборку всё равно не спасала: Next.js на
// этапе "Collecting page data" может выполнять generateMetadata()/саму
// страницу для валидации маршрута НЕЗАВИСИМО от того, что вернул
// generateStaticParams — пустой список не гарантирует, что backend не
// дёрнут во время build (подтверждено несколькими независимыми issue в
// vercel/next.js: №35534, №72779 — тот же класс ошибки "Failed to collect
// page data", тот же официально задокументированный фикс).
//
// Правильный, не костыльный механизм — `dynamic = 'force-dynamic'`:
// полностью выводит маршрут из pipeline статической генерации, поэтому
// НИ generateMetadata, НИ компонент страницы не выполняются во время
// `next build` вообще, ни при каких обстоятельствах. Оба — только на
// реальный входящий запрос, когда backend (http://backend:8000) уже
// поднят как часть Compose-сети. generateStaticParams в этой модели не
// нужен вовсе (нечего пререндерить — весь маршрут принципиально
// динамический), поэтому убран, а не оставлен как мёртвый код.
//
// Компромисс: полностью убирается Full Route Cache — каждый показ
// страницы товара идёт живым запросом к backend, без ISR-кэширования
// (revalidate по этой же причине больше не применим и убран). Для
// витрины, где остаток/цена/активная скидка должны быть точными
// (см. WORSENING_STOCK_TRANSITIONS в backend/app/domain/enums.py —
// именно эти данные показываются здесь), это осознанно приемлемо: показать
// устаревший остаток хуже, чем лишний, но быстрый запрос к своему же
// backend в той же Docker-сети.
export const dynamic = 'force-dynamic'

export default async function ProductPage({ params }: Props) {
  const { locale: localeParam, slug } = await params
  const locale = localeParam as Locale
  const product = await getProduct(slug, locale)

  if (!product) notFound()

  const breadcrumb = breadcrumbJsonLd([
    { name: locale === 'ru' ? 'Главная' : locale === 'uz' ? 'Bosh sahifa' : 'Home', url: absoluteUrl(locale) },
    { name: product.categoryName, url: absoluteUrl(locale, `/catalog/${product.categorySlug}`) },
    { name: product.name, url: absoluteUrl(locale, `/product/${slug}`) },
  ])

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(productJsonLd(product, locale)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumb) }}
      />
      {/* key — при переходе на другой товар/язык состояние выбора (размер, цвет, фото) не должно
          переезжать со старого товара на новый. */}
      <ProductPageClient key={`${locale}/${slug}`} slug={slug} initialProduct={product} />
    </>
  )
}
