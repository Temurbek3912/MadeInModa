'use client'
import { useState, useEffect, type FormEvent } from 'react'
import Link from 'next/link'
import { HeaderGarland, HeaderLogoDecor } from '@/components/theme/decor/HeaderDecor'
import { usePathname, useRouter } from 'next/navigation'
import { useUIStore } from '@/lib/ui-store'
import { useLocale } from '@/hooks/useLocale'
import { useCartItems } from '@/hooks/useCart'
import { useFavorites } from '@/hooks/useFavorites'
import { useCustomerAuth } from '@/hooks/useCustomerAuth'
import { useSearchSuggestions } from '@/hooks/useProducts'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useT, formatPrice } from '@/lib/i18n'
import { SUPPORTED_LOCALES, type Locale } from '@/core/domain'
import SafeImage from '@/components/ui/SafeImage'
import Logo from '@/components/ui/Logo'

const LOCALE_COOKIE = 'moda_locale'

export default function Header() {
  const locale = useLocale()
  const pathname = usePathname()
  const router = useRouter()
  const { theme, setTheme, toggleCart, setPreferredLocale, focusCatalogSearch } = useUIStore()
  const { count: cartCount } = useCartItems()
  const { productIds: wishlistIds } = useFavorites()
  const { customer } = useCustomerAuth()
  const t = useT(locale)

  const [scrolled,   setScrolled]   = useState(false)
  const [menuOpen,   setMenuOpen]   = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQ,    setSearchQ]    = useState('')
  const [suggestionsVisible, setSuggestionsVisible] = useState(false)
  const debouncedSearchQ = useDebouncedValue(searchQ, 250)
  const { data: suggestions } = useSearchSuggestions(debouncedSearchQ, locale)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  /**
   * Баг (2026-07-30): setTheme() менял только значение в zustand-сторе,
   * но ничего не применяло класс `.dark` (см. globals.css) к <html> —
   * кнопка переключения темы визуально ничего не делала. `suppressHydrationWarning`
   * на <html> в app/layout.tsx как раз и означает, что класс должен
   * проставляться здесь, на клиенте, после гидратации.
   */
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const navItems = [
    { label: t.nav.new,      href: `/${locale}/new`      },
    { label: t.nav.catalog,  href: `/${locale}/catalog`  },
    { label: t.nav.sale,     href: `/${locale}/sale`     },
    { label: t.nav.stores,   href: `/${locale}/stores`   },
    { label: t.nav.about,    href: `/${locale}/about`    },
  ]

  /** Заменяет только locale-сегмент в текущем pathname — человек остаётся на той же странице. */
  function switchLocale(next: Locale) {
    const segments = pathname.split('/').filter(Boolean)
    segments[0] = next
    const newPath = `/${segments.join('/')}`
    setPreferredLocale(next)
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}`
    router.push(newPath)
  }

  /**
   * Поиск (2026-07, фаза 1 п.1): backend уже поддерживает полнотекстовый
   * поиск (GET /products?q=...), findPage()/ProductService уже принимают
   * `search` с прошлой волны интеграции (см. IProductRepository.ts) — не
   * хватало только перехода на /catalog с параметром. Пустой запрос не
   * отправляем — незачем открывать пустой каталог.
   */
  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault()
    const q = searchQ.trim()
    if (!q) return
    setSearchOpen(false)
    setSuggestionsVisible(false)
    router.push(`/${locale}/catalog?q=${encodeURIComponent(q)}`)
  }

  function handleSuggestionClick() {
    setSearchOpen(false)
    setSuggestionsVisible(false)
    setSearchQ('')
  }

  /**
   * 29.09.2026: /{locale}/catalog, /{locale}/new, /{locale}/sale и
   * /{locale}/catalog/[category] — все четыре рендерят CatalogView.tsx, у
   * которого уже есть собственное, всегда видимое поле поиска рядом с
   * "Фильтры" (см. комментарий у catalogSearchSignal в ui-store.ts). На
   * этих путях лупа шапки переиспользует его вместо второй панели.
   */
  const isCatalogPath = /^\/[a-z]{2}\/(catalog|new|sale)(\/|$)/.test(pathname)

  function handleSearchIconClick() {
    if (isCatalogPath) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      focusCatalogSearch()
    } else {
      setSearchOpen(o => !o)
    }
  }

  return (
    <>
      {/* 07.11.2026: бегущая строка над шапкой («Два магазина в Фергане • Ежедневно с 10:00 до 20:00 • …»)
          убрана по просьбе владельца. Тексты `t.ticker` из i18n удалены; CSS `.ticker-wrap/.ticker-inner`
          остаётся — им пользуется бегущая строка брендов на главной (`BrandsSection.tsx`). Шапка и так
          `sticky top-0`, поэтому на отступы липких элементов (тулбар каталога `top-14` и др.) это не влияет.
          Распорка 8px ниже: убор на логотипе (колпак, берет, шапка) выступает над шапкой до 7px (замер по всем
          сезонам и праздникам, 07.11.2026), раньше он заходил на бегущую строку, а без неё верх убора обрезался
          краем окна. Распорка в обычном потоке (не липкая): на самом верху страницы убор виден целиком, при
          прокрутке шапка прилипает к верху и убор, как и раньше, чуть обрезается. Высоту самой шапки не меняем —
          от неё зависят `top-14` у тулбара каталога и строка поиска/меню (`top-full`). */}
      <div aria-hidden="true" className="h-[8px]" />
      <header className={`sticky top-0 z-50 bg-[var(--white)] transition-shadow duration-300 ${scrolled ? 'shadow-sm' : ''}`}>
        <HeaderGarland />
        <div className="wrapper">
          <div className="flex items-center justify-between h-14">

            <div className="flex items-center gap-6">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex flex-col gap-[5px] w-5 cursor-pointer lg:hidden"
                aria-label="Menu"
              >
                <span className={`block h-px bg-[var(--black)] transition-all duration-300 ${menuOpen ? 'rotate-45 translate-y-[6px]' : ''}`} />
                <span className={`block h-px bg-[var(--black)] transition-all duration-300 ${menuOpen ? 'opacity-0' : ''}`} />
                <span className={`block h-px bg-[var(--black)] transition-all duration-300 ${menuOpen ? '-rotate-45 -translate-y-[6px]' : ''}`} />
              </button>

              <nav className="hidden lg:flex items-center gap-7">
                {navItems.map((item) => (
                  <Link key={item.href} href={item.href} className="nav-link text-[var(--black)]">
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            {/* 06.11.2026: вместо текста «MADE IN MODA» + подписи «FERGANA» — настоящий логотип владельца
                (`<Logo>`: слово с сумкой «IN», светлый/тёмный вариант по теме). Размер задаёт `.logo-link`
                в globals.css (на узких экранах плавно меньше — иначе слово налезает на переключатель темы).
                Подпись «FERGANA» убрана: в логотипе её нет, а с ней шапка выше 56px. */}
            <Link href={`/${locale}`} className="logo-link absolute left-1/2 top-[3px] -translate-x-1/2 block" aria-label="Made in Moda">
              <HeaderLogoDecor />
              <Logo variant="wordmark" background="auto" />
            </Link>

            <div className="flex items-center gap-3 sm:gap-4">
              <div className="hidden md:flex items-center gap-1">
                {SUPPORTED_LOCALES.map((l) => (
                  <button
                    key={l}
                    onClick={() => switchLocale(l)}
                    lang={l}
                    className={`text-2xs font-medium tracking-widest uppercase px-1.5 py-0.5 transition-all duration-200
                      ${locale === l ? 'text-[var(--black)] underline underline-offset-2' : 'text-[var(--gray)] hover:text-[var(--black)]'}`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                className="text-[var(--black)] hover:opacity-60 transition-opacity"
                aria-label="Toggle theme"
              >
                {theme === 'light' ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                )}
              </button>

              <button
                onClick={handleSearchIconClick}
                className="text-[var(--black)] hover:opacity-60 transition-opacity"
                aria-label={t.nav.search}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
              </button>

              <Link href={`/${locale}/wishlist`} className="relative text-[var(--black)] hover:opacity-60 transition-opacity" aria-label={t.nav.wishlist}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                {wishlistIds.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[var(--rose-fill)] text-white text-2xs w-3.5 h-3.5 rounded-full flex items-center justify-center font-medium leading-none">
                    {wishlistIds.length}
                  </span>
                )}
              </Link>

              <Link href={`/${locale}/account`} className="hidden md:block text-[var(--black)] hover:opacity-60 transition-opacity" aria-label={t.nav.account}>
                {customer?.avatarUrl ? (
                  // 14.10.2026: было голым `next/image` — именно это роняло ВСЮ
                  // страницу (не только страницу товара, а любую, т.к. шапка общая)
                  // через тот же render-time throw, который уже чинили 10.10 в
                  // SafeImage. Этот конкретный `<Image>` тогда не заметили, потому
                  // что сид-данные не задают avatarUrl — всплывает только у
                  // реального покупателя с внешним avatarUrl (напр. Google-логин
                  // с доменом вне images.remotePatterns). См. CLAUDE.md.
                  <div className="relative w-5 h-5 rounded-full overflow-hidden">
                    {/* Без hideOnFail: иначе при сбое загрузки аватара тут остаётся
                        невидимый пустой кружок — ссылка на аккаунт пропадает из
                        шапки визуально, хотя технически никуда не делась.
                        Проверено вживую (см. CLAUDE.md, 14.10.2026). */}
                    <SafeImage src={customer.avatarUrl} alt={customer.fullName} fill sizes="20px" className="object-cover" />
                  </div>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                )}
              </Link>

              <button
                onClick={() => toggleCart()}
                className="relative text-[var(--black)] hover:opacity-60 transition-opacity"
                aria-label={t.nav.cart}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[var(--black)] text-[var(--white)] text-2xs w-3.5 h-3.5 rounded-full flex items-center justify-center font-medium leading-none">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/*
          Баг (2026-08-28): этот блок раньше был `relative` и рос в обычном
          потоке (`max-h-16` добавлял реальную высоту <header>) — открытая
          строка поиска увеличивала фактическую высоту sticky-хедера сверх
          56px (h-14), а CatalogView.tsx приклеивает свою панель
          фильтров/сортировки на жёсткий `top-14` (=56px, высота хедера БЕЗ
          открытого поиска). В результате при открытом поиске в каталоге
          хедер (z-50) наезжал на панель фильтров (z-30) — именно то
          "поиск и фильтры перекрываются", на что жаловался владелец.
          Мобильное меню (`menuOpen`) ниже в этом же файле — та же структура
          (`absolute top-full`, не меняет высоту header). 23.09.2026:
          здесь ошибочно считалось, что у меню всё уже правильно — по факту
          у него было ТО ЖЕ наложение на панель фильтров, что и у поиска
          ниже, просто ещё не найденное. Разбор и фикс — прямо у самого
          меню, ближе к концу файла, не здесь.

          09.09–11.09.2026, продолжение той же жалобы: сам по себе фикс выше
          не решал наложение до конца. Строка поиска — `position: absolute`
          от <header>, `top: 100%` — то есть при открытии встаёт РОВНО в ту
          же точку экрана, что и `sticky top-14` панель фильтров/сортировки
          CatalogView.tsx, как только она проскроллена в приклеенное
          состояние (top-14 == h-14 по величине, оба берут одно и то же
          деление шкалы Tailwind — 56px). Оба блока непрозрачны
          (`bg-[var(--white)]`), поэтому один молча перекрывает другой без
          всякого визуального объяснения — будто поиск и фильтры "стоят
          друг на друге". Добавляю затемняющую подложку под строку поиска —
          тот же паттерн, что уже используется для шторки фильтров ниже в
          CatalogView.tsx (`fixed inset-0 bg-black/40`) — теперь наложение
          читается как намеренный оверлей поверх страницы, а не как баг, и
          клик по подложке закрывает поиск.
        */}
        <div
          className={`fixed inset-0 bg-black/40 z-40 transition-opacity duration-300 ${searchOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          onClick={() => setSearchOpen(false)}
        />
        {/* 10.10.2026 — жалоба владельца со скриншотом: на странице каталога
            иконка-лупа и обрезок текста "Поиск" накладываются на кнопку
            "Фильтры" уже ПОСЛЕ закрытия этого выпадающего поиска из шапки.
            Нашёл и воспроизвёл вживую (headless-браузер, скриншот
            `/ru/catalog`) — ровно этот глитч. Причина: `overflow-visible`
            здесь был БЕЗУСЛОВНЫМ базовым классом, а `overflow-hidden`
            добавлялся ТОЛЬКО в закрытой ветке — то есть при `searchOpen ===
            false` на элементе одновременно висели ОБА класса. Порядок
            классов в JSX-строке не определяет, какой победит в CSS —
            Tailwind компилирует все использованные утилиты в ОДИН
            стиль-лист в своём фиксированном порядке, и `overflow-visible`
            там стабильно шёл позже `overflow-hidden`, то есть побеждал
            всегда, независимо от `searchOpen`. Итог: `max-h-0` обнулял
            высоту блока, но `overflow: visible` не давал его содержимому
            (иконке/плейсхолдеру поля) реально скрыться — оно вылезало за
            пределы нулевой высоты и накладывалось на то, что было под
            шапкой (на странице каталога — именно на "Фильтры", см. CSS
            `sticky top-14` у тулбара `CatalogView.tsx`, вставшего ровно под
            шапкой). Фикс — оба класса стали СТРОГО взаимоисключающими
            (никогда оба на элементе одновременно): `overflow-visible`
            нужен был только пока открыто — чтобы подсказки поиска
            (`suggestionsVisible`, ниже) не обрезались по высоте
            родителя — теперь он живёт в ветке `searchOpen`, а не отдельно. */}
        <div className={`absolute top-full left-0 right-0 z-50 bg-[var(--white)] transition-all duration-300 ${searchOpen ? 'max-h-16 overflow-visible border-t border-[var(--gray-border)] shadow-sm' : 'max-h-0 overflow-hidden'}`}>
          <div className="wrapper py-3">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-3">
              <button type="submit" aria-label={t.nav.search} className="text-[var(--gray)] flex-shrink-0 hover:text-[var(--black)] transition-colors">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
              </button>
              <input
                autoFocus={searchOpen}
                value={searchQ}
                onChange={(e) => { setSearchQ(e.target.value); setSuggestionsVisible(true) }}
                onFocus={() => setSuggestionsVisible(true)}
                onBlur={() => setTimeout(() => setSuggestionsVisible(false), 150)}
                placeholder={t.common.search + '...'}
                className="flex-1 bg-transparent text-sm font-light focus:outline-none placeholder:text-[var(--gray)]"
              />
              {searchQ && (
                <button type="button" onClick={() => setSearchQ('')} className="text-[var(--gray)] hover:text-[var(--black)]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              )}
            </form>
          </div>

          {/* 2026-08-02: раньше поиск умел только полный переход на /catalog
              по Enter — подсказок на ходу не было вообще, хотя backend уже
              поддерживал поиск (см. useSearchSuggestions). */}
          {suggestionsVisible && debouncedSearchQ.trim().length >= 2 && suggestions && suggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 bg-[var(--white)] border-t border-[var(--gray-border)] shadow-lg z-40">
              <div className="wrapper py-2">
                {suggestions.map(p => (
                  <Link
                    key={p.id}
                    href={`/${locale}/product/${p.slug}`}
                    onClick={handleSuggestionClick}
                    className="flex items-center gap-3 py-2 hover:bg-[var(--gray-light)] transition-colors -mx-2 px-2"
                  >
                    <div className="relative w-10 h-12 flex-shrink-0 bg-[var(--gray-light)] overflow-hidden">
                      <SafeImage src={p.primaryImageUrl} alt={p.name} fill sizes="40px" className="object-cover" />
                    </div>
                    <span className="flex-1 text-sm text-[var(--black)] truncate">{p.name}</span>
                    <span className="text-xs text-[var(--gray)] flex-shrink-0">{formatPrice(p.minPrice, locale)}</span>
                  </Link>
                ))}
                <button
                  onClick={handleSearchSubmit}
                  className="w-full text-left text-xs font-medium tracking-wide uppercase text-[var(--gray)] hover:text-[var(--black)] transition-colors py-2 -mx-2 px-2"
                >
                  {locale === 'ru' ? `Все результаты для «${debouncedSearchQ}»` : locale === 'uz' ? `«${debouncedSearchQ}» uchun barcha natijalar` : `All results for "${debouncedSearchQ}"`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/*
          23.09.2026: у мобильного меню (единственный способ перейти между
          разделами на телефоне — `nav` выше скрыт до `lg:`) была та же
          болезнь, что и у поиска до фикса 09-11.09 — `absolute top-full`
          без подложки и без z-index молча ложится на `sticky top-14`
          панель фильтров/сортировки каталога (`max-h-screen` при открытии
          даёт для этого ещё больше места, чем `max-h-16` у поиска). Тот же
          фикс: подложка + явный z-index. Разбор наложения — в комментарии
          у блока поиска чуть выше.
        */}
        <div
          className={`lg:hidden fixed inset-0 bg-black/40 z-40 transition-opacity duration-300 ${menuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          onClick={() => setMenuOpen(false)}
        />
        <div className={`lg:hidden absolute top-full left-0 right-0 z-50 bg-[var(--white)] border-t border-[var(--gray-border)] transition-all duration-300 overflow-hidden overflow-y-auto ${menuOpen ? 'max-h-screen' : 'max-h-0'}`}>
          <nav className="wrapper py-6 flex flex-col gap-5">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="text-sm font-medium tracking-wider uppercase text-[var(--black)]"
              >
                {item.label}
              </Link>
            ))}
            <div className="divider" />
            <div className="flex gap-3">
              {SUPPORTED_LOCALES.map((l) => (
                <button
                  key={l}
                  onClick={() => { switchLocale(l); setMenuOpen(false) }}
                  className={`text-xs font-medium tracking-widest uppercase ${locale === l ? 'text-[var(--black)] underline' : 'text-[var(--gray)]'}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </nav>
        </div>
      </header>
    </>
  )
}
