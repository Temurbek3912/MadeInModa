'use client'
import { useLocale } from '@/hooks/useLocale'
import { useT } from '@/lib/i18n'
import SafeImage from '@/components/ui/SafeImage'
import HeroDecor from '@/components/theme/decor/HeroDecor'
import Logo from '@/components/ui/Logo'
import heroConfig from '@/lib/hero-config.json'

/* Первый экран главной. Два режима — `src/lib/hero-config.json` (`"mode"`):

   "logo"  (с 07.11.2026, по просьбе владельца: «поставить наш лого как фото на главный экран») —
           логотип (девушка + слово MADE IN MODA) крупно по центру на фирменном фоне, как будто это и есть
           фотография. Светлая тема: фон цвета исходной картинки логотипа (#EEF2F3) с мягким светом в центре и
           фиолетовое слово; тёмная тема: почти чёрный фон (#0A0A0A, как `--ink`) и белое слово с розовой сумкой —
           те же два варианта, что владелец нарисовал сам. Подпись SmartSoft на сайте не показывается.
   "photo" — одна большая фотография на всю ширину, `public/hero/hero.jpg` (так было с 23.10.2026).

   Переключает не код, а команды: `npm run hero:set -- фото.jpg` кладёт фото и включает "photo",
   `npm run hero:logo` возвращает логотип. Руками `hero-config.json` править не нужно.

   --- Режим "photo" (история и правила; они действуют, когда на сайте фотография) ---

   23.10.2026: по прямой просьбе владельца убран весь текст первого экрана
   ("Мода, рождённая в Фергане", подзаголовок, обе кнопки, монограмма "M",
   индикатор прокрутки) — вместо него ОДНА большая фотография на всю
   ширину. Ничего поверх неё не рисуется: ни затемняющего слоя, ни подписей —
   вся выразительность в самом кадре.

   Фото — локальный файл `public/hero/hero.jpg`, НЕ внешняя ссылка: внешний
   хотлинк (Unsplash) у владельца уже один раз не загрузился (см.
   changelog/2026-09-23-hero-redesign.md). Чтобы сменить фото — `npm run hero:set`
   (JPEG, лучше от 2400px по ширине; формат горизонтальный 16:9 или шире).
   ВАЖНО: сейчас там ВРЕМЕННАЯ заглушка — сгенерированная драпировка шёлка,
   а не настоящая фотография (см. changelog/2026-10-23-hero-photo.md).

   `object-[50%_35%]` — точка фокуса: кадрирование (`object-cover`) на узких и
   широких экранах обрезает края, и при таком значении по вертикали остаётся
   верхняя треть кадра, где обычно лицо/верх образа. Если на реальном фото
   главное расположено иначе — менять только это значение.

   `<h1 className="sr-only">` — заголовок страницы остаётся для поисковиков и
   экранных дикторов (у главной не должно оставаться страницы без h1), но
   визуально его нет (в обоих режимах). Если когда-нибудь понадобится убрать и его —
   это решение про SEO, а не про дизайн.

   Качество картинки НЕ задаём (`quality` по умолчанию = 75): 23.10.2026 был
   `quality={85}` + `images.qualities` в next.config.js — и у владельца на
   `npm run dev` фото первого экрана падало с 400 `"q" parameter (quality) of
   85 is not allowed`: dev-сервер читает next.config.js только при запуске
   (пишет "Found a change in next.config.js. Restart the server"), страница
   уже просила q=85, а оптимизатор ещё знал только 75. Нестандартное качество
   — хрупкая зависимость от того, перезапущен ли сервер, ради неё не стоит
   рисковать главным кадром сайта. Нужно качество выше — подготовить JPEG
   нужного качества заранее, оптимизатор и так не пережимает без необходимости.

   `priority` — это самое большое изображение первого экрана (LCP), его надо
   грузить сразу, а не лениво. `hideOnFail` — если файл по какой-то причине не
   загрузился, остаётся фирменный тёмный фон секции, а не значок-вешалка
   посреди огромного экрана. */

const MODE: 'logo' | 'photo' = heroConfig.mode === 'photo' ? 'photo' : 'logo'

export default function HeroSection() {
  const locale = useLocale()
  const t = useT(locale)

  if (MODE === 'photo') {
    return (
      <section className="relative h-[88svh] min-h-[420px] max-h-[960px] overflow-hidden bg-[#1A0F14]">
        <h1 className="sr-only">{t.home.heroTitle}</h1>
        <SafeImage
          src="/hero/hero.jpg"
          alt={t.home.heroImageAlt}
          fill
          priority
          fetchPriority="high"
          sizes="100vw"
          hideOnFail
          className="object-cover object-[50%_35%]"
        />
        <HeroDecor />
      </section>
    )
  }

  /* Режим "logo". Размер/положение — `.hero-brand*` в globals.css. Логотип — `<img>` внешнего SVG (см. Logo.tsx),
     `background="auto"`: светлый или тёмный вариант по теме сайта. `decorative`: название бренда уже в шапке,
     а у страницы есть h1 — дикторам логотип второй раз не читаем. Диорама сезона/праздника (`HeroDecor`) и
     частицы работают как и на фото: гирлянда сверху, предметы по краям «пола»; центр свободен. */
  return (
    <section className="hero-brand relative h-[88svh] min-h-[420px] max-h-[960px] overflow-hidden">
      <h1 className="sr-only">{t.home.heroTitle}</h1>
      <div className="hero-brand-logo-wrap" aria-hidden="true">
        <Logo variant="lockup" background="auto" decorative priority className="hero-brand-logo" />
      </div>
      <HeroDecor />
    </section>
  )
}
