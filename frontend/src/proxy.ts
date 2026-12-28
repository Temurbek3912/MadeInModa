import { NextRequest, NextResponse } from 'next/server'

const SUPPORTED_LOCALES = ['ru', 'uz', 'en'] as const
const DEFAULT_LOCALE = 'ru'
const LOCALE_COOKIE = 'moda_locale'

type Locale = typeof SUPPORTED_LOCALES[number]

function isSupportedLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

/** Достаёт первый поддерживаемый язык из заголовка Accept-Language браузера. */
function detectLocaleFromHeader(acceptLanguage: string | null): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE
  const preferred = acceptLanguage
    .split(',')
    .map(part => part.split(';')[0].trim().split('-')[0].toLowerCase())
  for (const lang of preferred) {
    if (isSupportedLocale(lang)) return lang
  }
  return DEFAULT_LOCALE
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Админка, статика и API живут вне локализованных маршрутов — не трогаем.
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/favicon.ico' ||
    pathname === '/sitemap.xml' ||
    pathname === '/robots.txt' ||
    /\.[a-zA-Z0-9]+$/.test(pathname) // файлы с расширением (картинки и т.п.)
  ) {
    return NextResponse.next()
  }

  const segments = pathname.split('/').filter(Boolean)
  const firstSegment = segments[0]

  // Путь уже содержит валидный locale-префикс — пропускаем без изменений.
  if (firstSegment && isSupportedLocale(firstSegment)) {
    return NextResponse.next()
  }

  // Нет префикса — определяем язык: сначала cookie (если человек уже выбирал),
  // иначе Accept-Language браузера, иначе DEFAULT_LOCALE.
  const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value
  const locale = cookieLocale && isSupportedLocale(cookieLocale)
    ? cookieLocale
    : detectLocaleFromHeader(request.headers.get('accept-language'))

  const newUrl = request.nextUrl.clone()
  newUrl.pathname = `/${locale}${pathname === '/' ? '' : pathname}`

  const response = NextResponse.redirect(newUrl)
  response.cookies.set(LOCALE_COOKIE, locale, { maxAge: 60 * 60 * 24 * 365, path: '/' })
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
}
