import type { MetadataRoute } from 'next'
import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from '@/core/domain'
import { ProductService, CategoryService } from '@/core/services'
import { absoluteUrl } from '@/lib/seo/urls'

/**
 * Next.js рендерит этот файл как /sitemap.xml автоматически.
 * Каждая языковая версия каждой страницы — отдельная запись, как того
 * требует корректная мультиязычная индексация (а не одна запись на 3 языка).
 *
 * 29.08.2026: НАЙДЕНО при аудите — та же болезнь, что и у product/[slug] и
 * catalog/[category] (см. развёрнутый комментарий там же и в CLAUDE.md):
 * `sitemap.ts` — специальный файл-конвенция App Router, который Next.js по
 * умолчанию пытается статически сгенерировать на `next build`, дёргая
 * ProductService/CategoryService → backend. Внутри Docker multi-stage build
 * backend-контейнера физически ещё нет — билд падал бы точно так же, как
 * падал product/[slug] до фикса.
 *
 * Стандартный совет для "динамического sitemap" в документации/сообществе —
 * `export const revalidate = N` (ISR). Сознательно НЕ используется здесь:
 * `revalidate` без `force-dynamic` не даёт гарантии пропуска попытки
 * построить страницу при сборке (именно на этом уже дважды падал билд этого
 * же проекта на product/category, пока не был применён `force-dynamic`) —
 * не стал рисковать третьей попыткой "предположительно должно сработать" на
 * файле, config-поведение которого при билде отличается от обычной page.tsx
 * недостаточно задокументировано, чтобы быть уверенным. `force-dynamic` —
 * единственный подтверждённый в этом самом проекте механизм.
 *
 * Компромисс: sitemap.xml генерируется заново на каждый запрос, без
 * кэширования. Для файла, который дёргают в основном поисковые роботы (не
 * реальные посетители, не на каждый pageview) — нагрузка на backend
 * незначительна, тот же принцип, что уже применён к product/category.
 */
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([
    ProductService.list(DEFAULT_LOCALE),
    CategoryService.list(DEFAULT_LOCALE),
  ])

  const staticPaths = ['', '/catalog', '/new', '/sale', '/stores', '/about']
  const infoPaths = ['/info/payment', '/info/delivery', '/info/returns', '/info/size-guide']

  const entries: MetadataRoute.Sitemap = []

  for (const locale of SUPPORTED_LOCALES) {
    for (const path of staticPaths) {
      entries.push({
        url: absoluteUrl(locale, path),
        lastModified: new Date(),
        changeFrequency: path === '' ? 'daily' : 'weekly',
        priority: path === '' ? 1 : 0.7,
      })
    }

    for (const path of infoPaths) {
      entries.push({
        url: absoluteUrl(locale, path),
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.3,
      })
    }

    for (const category of categories) {
      entries.push({
        url: absoluteUrl(locale, `/catalog/${category.slug}`),
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.8,
      })
    }

    for (const product of products) {
      entries.push({
        url: absoluteUrl(locale, `/product/${product.slug}`),
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.6,
      })
    }
  }

  return entries
}
