import type { Metadata } from 'next'
// 30.10.2026: шрифты свои (npm @fontsource), а не @import с fonts.googleapis.com — тот блокировал отрисовку,
// делал цепочку из двух внешних запросов и не открывался в сетях, где Google закрыт.
// 10.11.2026: подключаем ОСНОВНЫЕ файлы весов (`400.css`, `500.css`…), а не подмножества по отдельности
// (`latin-400.css`, `cyrillic-ext-400.css`…). У файлов-подмножеств в @font-face НЕТ `unicode-range`, поэтому
// браузер скачивал ВСЕ подмножества на каждой странице (12 файлов, 209 КБ на главной, из них ≈70 КБ — кириллица
// расширенная, которой на сайте нет). В основных файлах у каждого подмножества свой `unicode-range`: браузер берёт
// только те, чьи символы реально есть на странице (латиница + кириллица; ў қ ғ ҳ — по надобности).
import '@fontsource/eb-garamond/400.css'
import '@fontsource/eb-garamond/500.css'
import '@fontsource/eb-garamond/400-italic.css'
import '@fontsource/roboto/300.css'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@/styles/globals.css'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/urls'

export const metadata: Metadata = {
  title: {
    default: 'Made in Moda — Женская мода в Фергане',
    template: '%s | Made in Moda',
  },
  description: 'Made in Moda — премиальная женская одежда в Фергане. Платья, жакеты, сумки, обувь и аксессуары. Два магазина в Фергане.',
  authors: [{ name: 'Made in Moda' }],
  // 06.11.2026: превью ссылки по умолчанию — логотип (страницы со своим `openGraph` задают картинку сами, см. lib/seo/urls.ts)
  openGraph: { siteName: 'Made in Moda', type: 'website', images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
}

interface Props {
  children: React.ReactNode
}

/**
 * ВАЖНО про `lang`: корневой layout стоит ВЫШЕ сегмента `[locale]` и параметра `locale` не получает
 * (до 31.10.2026 здесь читался `params.locale` — он всегда был пуст, и `<html lang>` на `/uz` и `/en`
 * оставался `ru`). Поэтому в разметке от сервера `lang="ru"` — это и есть верное значение для `/admin`
 * (админка всегда на русском), а язык витрины выставляет `app/[locale]/layout.tsx`:
 * встроенный скрипт при разборе страницы + `HtmlLang` при переходе между языками.
 * Настоящее решение «в HTML от сервера» — корневой layout внутри `app/[locale]` и второй корневой
 * layout для `/admin`; в Next 16 это требует ЭКСПЕРИМЕНТАЛЬНОГО `global-not-found.js` (иначе у двух
 * корневых layout нет общей страницы 404) — осознанно не делалось, см. CLAUDE.md. Читать `headers()`
 * в корне нельзя: все статические страницы витрины стали бы динамическими.
 *
 * 2026-08-02: Analytics (GA4/Яндекс.Метрика) и баннер согласия на cookie
 * раньше рендерились здесь — то есть и на /admin тоже, смешивая заходы
 * сотрудников в админку с посещениями реальных покупателей в счётчиках.
 * Перенесены в [locale]/layout.tsx — только витрина, не /admin.
 */
export default function RootLayout({ children }: Props) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head />
      <body className="bg-[var(--white)] text-[var(--black)]">
        {children}
      </body>
    </html>
  )
}
