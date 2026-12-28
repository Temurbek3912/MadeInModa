import { SUPPORTED_LOCALES, type Locale } from '@/core/domain'
import { resolveMediaUrl } from '@/lib/media'

/**
 * Базовый домен сайта. В продакшене должен прийти из переменной окружения —
 * сейчас захардкожен как заявленный домен бренда, чтобы sitemap/canonical/OG
 * работали корректно уже на этом этапе (до настройки реального хостинга).
 */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://madeinmoda.uz'

/**
 * Картинка превью ссылки по умолчанию (06.11.2026): логотип на светлом фоне, 1200×630, файл `public/og-default.png`
 * (собирается из `public/brand/logo-lockup.svg`). Нужна ЯВНО в каждом `openGraph`/`twitter`: страница, у которой
 * есть свой `openGraph`, ПОЛНОСТЬЮ заменяет верхний (Next не сливает поля), и картинка из корневого layout
 * или файл `app/opengraph-image.png` до неё не доходят (проверено на сборке). У товара своя картинка (фото товара).
 */
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.png`
export const DEFAULT_OG_IMAGES = [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'Made in Moda' }]

/**
 * Строит абсолютный URL для конкретной локали и пути.
 * path должен начинаться с '/' и НЕ содержать locale-префикс —
 * он добавляется здесь, в одном месте, чтобы не размазывать формат
 * "/{locale}{path}" по всему проекту.
 *
 * @example absoluteUrl('en', '/catalog/dresses') → 'https://madeinmoda.uz/en/catalog/dresses'
 * @example absoluteUrl('ru', '/') → 'https://madeinmoda.uz/ru'
 */
export function absoluteUrl(locale: Locale, path: string = ''): string {
  const cleanPath = path === '/' ? '' : path
  return `${SITE_URL}/${locale}${cleanPath}`
}

/**
 * Строит карту альтернативных языковых версий для Next.js Metadata API
 * (metadata.alternates.languages) — это то, что рендерится как
 * <link rel="alternate" hreflang="..."> в <head>.
 *
 * Включает x-default (указывает на дефолтную локаль) — рекомендация Google
 * для случаев, когда нет точного соответствия языку пользователя.
 *
 * @example buildAlternateLanguages('/catalog/dresses')
 * → { ru: '.../ru/catalog/dresses', uz: '.../uz/...', en: '.../en/...', 'x-default': '.../ru/...' }
 */
export function buildAlternateLanguages(path: string = ''): Record<string, string> {
  const entries = SUPPORTED_LOCALES.map(locale => [locale, absoluteUrl(locale, path)] as const)
  const defaultEntry = entries.find(([locale]) => locale === 'ru')!
  return {
    ...Object.fromEntries(entries),
    'x-default': defaultEntry[1],
  }
}

/**
 * 2026-08-28: локальные demo-фото товаров (`/demo-products/...`, см.
 * seed.py) хранятся как ОТНОСИТЕЛЬНЫЕ пути — так они грузятся через
 * next/image без правки images.remotePatterns и одинаково работают что в
 * dev, что за любым доменом в проде. Но og:image/JSON-LD по спецификации
 * ожидают АБСОЛЮТНЫЙ URL — не все краулеры (мессенджеры, соцсети)
 * надёжно резолвят относительные пути. Эта функция — единственное место,
 * где относительный путь превращается в абсолютный для таких случаев.
 * Внешние URL (например, ссылки на Unsplash, если товар без demo-фото
 * использует их) возвращаются без изменений.
 *
 * 29.09.2026: реально загруженные фото (`/media/...`, см. lib/media.ts)
 * сначала пропускаются через resolveMediaUrl() — им нужен origin
 * backend'а, а не фронтенда (это два разных сервера, см. комментарий в
 * media.ts), поэтому обычная подстановка SITE_URL ниже для них была бы
 * неверной. Всё остальное (demo-пути, уже абсолютные URL) resolveMediaUrl
 * не трогает и возвращает как есть — дальнейшая логика этой функции для
 * них не меняется.
 */
export function absoluteAssetUrl(url: string): string {
  const resolved = resolveMediaUrl(url)
  if (/^https?:\/\//.test(resolved)) return resolved
  return `${SITE_URL}${resolved.startsWith('/') ? resolved : `/${resolved}`}`
}

/** OpenGraph locale-код — отличается от нашего внутреннего Locale формата (ru → ru_UZ и т.п.). */
export function toOgLocale(locale: Locale): string {
  switch (locale) {
    case 'ru': return 'ru_UZ'
    case 'uz': return 'uz_UZ'
    case 'en': return 'en_US'
  }
}
