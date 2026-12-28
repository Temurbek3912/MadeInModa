import type { Locale } from '@/core/domain'
import type { ProductDTO } from '@/core/dto/ProductDTO'
import type { CategoryDTO } from '@/core/dto/OrderDTO'
import { absoluteUrl, absoluteAssetUrl, SITE_URL } from './urls'

/**
 * Генераторы JSON-LD (schema.org) для разных типов страниц.
 * Next.js рендерит это как <script type="application/ld+json"> через
 * dangerouslySetInnerHTML в самой странице — см. использование в page.tsx файлах.
 */

/**
 * 06.09.2026: сериализация для `dangerouslySetInnerHTML` — обычный
 * `JSON.stringify()` НЕ экранирует `<`, поэтому если в название/описание
 * товара когда-нибудь попадёт буквальная подстрока `</script>` (например,
 * скопипащенная из другого источника при заполнении карточки в админке),
 * это преждевременно закроет тег `<script type="application/ld+json">` и
 * оставшийся текст браузер попытается распарсить как HTML — редкий, но
 * реальный класс XSS через JSON-LD. Экранирование `<` → `\u003c` внутри
 * JSON-строки семантически не меняет данные (JSON парсер видит тот же
 * символ), но делает разметку безопасной. Использовать эту функцию, а не
 * голый `JSON.stringify`, во ВСЕХ местах, где JSON-LD идёт в
 * `dangerouslySetInnerHTML`.
 */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Made in Moda',
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    sameAs: ['https://instagram.com/made_in_moda.fergana.sum'],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Фергана',
      addressCountry: 'UZ',
    },
  }
}

/**
 * Product schema — отдельный JSON-LD объект на каждый товар.
 * Цена берётся как минимальная среди активных вариантов (Google рекомендует
 * единую цену для Product без offers-массива; вариативность размер×цвет
 * обычно не требует отдельного AggregateOffer для fashion-каталогов).
 */
export function productJsonLd(product: ProductDTO, locale: Locale) {
  const url = absoluteUrl(locale, `/product/${product.slug}`)
  const inStock = product.totalStock > 0

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images.map(img => absoluteAssetUrl(img.url)),
    brand: { '@type': 'Brand', name: product.brand },
    sku: product.variants[0]?.sku,
    url,
    offers: {
      '@type': 'Offer',
      price: product.minPrice,
      priceCurrency: 'UZS',
      availability: inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      url,
    },
  }
}

/** CollectionPage schema для страницы категории — перечисляет товары как ItemList. */
export function categoryJsonLd(category: CategoryDTO, locale: Locale, productUrls: string[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.name,
    description: category.description,
    url: absoluteUrl(locale, `/catalog/${category.slug}`),
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: productUrls.map((url, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url,
      })),
    },
  }
}

export interface BreadcrumbItem {
  name: string
  url: string
}

export function breadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  }
}
