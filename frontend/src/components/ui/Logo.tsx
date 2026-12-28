import type { CSSProperties } from 'react'

/**
 * Логотип «Made in Moda» (06.11.2026) — векторные файлы из `public/brand/`.
 *
 * Почему `<img src>`, а не встроенный `<svg>`: путь одного слова — 18 КБ данных, лого с девушкой — 35 КБ.
 * Встроенные, они попадали бы в HTML КАЖДОЙ страницы (и в гидратацию); внешний файл браузер скачивает один раз
 * и кэширует. Поэтому не вставляй содержимое SVG в разметку.
 *
 * Фон, на котором стоит логотип (`background`):
 *  - 'light' — светлая подложка: фиолетовое слово, голубая девушка;
 *  - 'dark'  — тёмная подложка (подвал, админка, форма входа — там `--ink` всегда тёмный): белое слово, розовая сумка;
 *  - 'auto'  — как тема сайта: рисуются оба файла, CSS (`.logo-on-light` / `.logo-on-dark` в globals.css)
 *    показывает нужный по классу `.dark` на <html>. Скрытая картинка всё равно скачивается (оба файла ≈5 КБ
 *    в gzip, кэшируются) — зато при переключении темы логотип не пропадает на время загрузки.
 *
 * Размер задаёт вызывающий через `className`/`style` (ширина), высота считается по пропорциям файла
 * (`width`/`height` у <img> — размеры viewBox, чтобы место резервировалось до загрузки: без сдвига вёрстки).
 */
export type LogoVariant = 'wordmark' | 'lockup' | 'mark'
export type LogoBackground = 'auto' | 'light' | 'dark'

interface Source { light: string; dark: string; w: number; h: number }

const SOURCES: Record<LogoVariant, Source> = {
  // слово MADE [IN-сумка] MODA; viewBox 332×85
  wordmark: { light: '/brand/logo-wordmark.svg', dark: '/brand/logo-wordmark-dark.svg', w: 332, h: 85 },
  // девушка + слово (без SmartSoft); viewBox 476×232
  lockup: { light: '/brand/logo-lockup.svg', dark: '/brand/logo-lockup-dark.svg', w: 476, h: 232 },
  // только сумка «IN»; квадрат 92×92
  mark: { light: '/brand/logo-mark-purple.svg', dark: '/brand/logo-mark.svg', w: 92, h: 92 },
}

interface Props {
  variant?: LogoVariant
  background?: LogoBackground
  className?: string
  style?: CSSProperties
  /** Чисто оформительский повтор (например, крупный логотип на первом экране, когда название бренда
   *  уже есть в шапке): пустой `alt` + `aria-hidden`, чтобы экранный диктор не читал «Made in Moda» дважды. */
  decorative?: boolean
  /** Грузить сразу (для картинки на первом экране, видимой без прокрутки). */
  priority?: boolean
}

export default function Logo({ variant = 'wordmark', background = 'auto', className = '', style, decorative = false, priority = false }: Props) {
  const s = SOURCES[variant]
  // Один и тот же `alt` у обеих картинок безопасен: скрытая через display:none в дерево доступности не попадает.
  const common = {
    width: s.w, height: s.h, decoding: 'async' as const, draggable: false, style,
    ...(decorative ? { alt: '', 'aria-hidden': true as const } : { alt: 'Made in Moda' }),
    ...(priority ? { fetchPriority: 'high' as const } : {}),
  }

  if (background === 'light') return <img {...common} src={s.light} className={`logo-img ${className}`} />
  if (background === 'dark') return <img {...common} src={s.dark} className={`logo-img ${className}`} />
  return (
    <>
      <img {...common} src={s.light} className={`logo-img logo-on-light ${className}`} />
      <img {...common} src={s.dark} className={`logo-img logo-on-dark ${className}`} />
    </>
  )
}
