'use client'
import { useState, useEffect, useRef, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { useLocale } from '@/hooks/useLocale'
import { useT, formatPrice } from '@/lib/i18n'
import { useProducts, useCatalogFacets, useSearchSuggestions, type ProductFilterOptions } from '@/hooks/useProducts'
import { useCategories } from '@/hooks/useCategories'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUIStore } from '@/lib/ui-store'
import ProductCard from '@/components/ui/ProductCard'
import SafeImage from '@/components/ui/SafeImage'
import Link from 'next/link'
import type { Season } from '@/core/domain'

interface UserFilters {
  category?: string
  brand?: string[]
  size?: string[]
  color?: string[]
  in_stock?: boolean
  is_new?: boolean
  is_sale?: boolean
  /** 2026-08-11: одиночный выбор, как и category — "Зима" и "Осень" одновременно не имеют смысла. */
  season?: Exclude<Season, 'all'>
  price_min?: number
  price_max?: number
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'popular'
  search?: string
}

/**
 * Раньше проверялось точное совпадение с захардкоженным '#F5F5F5' (demo-белый) —
 * с реальными цветами из БД "белый"/светлый оттенок может быть любым hex,
 * который ввёл владелец, поэтому нужен настоящий расчёт яркости, а не
 * сравнение с одной магической строкой (2026-07, фаза 1 п.5 бэклога).
 */
function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.substring(0, 2), 16)
  const g = parseInt(clean.substring(2, 4), 16)
  const b = parseInt(clean.substring(4, 6), 16)
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false
  // Относительная яркость (упрощённая формула, без гамма-коррекции — для UI-контраста этого достаточно).
  return (0.299 * r + 0.587 * g + 0.114 * b) > 180
}

interface Props {
  /** Жёстко заданные фильтры страницы (напр. isNew на /new) — пользователь их не убирает. */
  presetFilters?: Partial<ProductFilterOptions>
  pageTitle?: string
  pageSubtitle?: string
}

/**
 * Баг (2026-07-30): раньше значением по умолчанию был литерал `{}` прямо
 * в деструктуризации параметров (`presetFilters = {}`). Для клиентского
 * компонента это значит, что при КАЖДОМ собственном ре-рендере
 * `CatalogViewInner` (а клик по любому фильтру — это и есть ре-рендер, он
 * же setFilters) JS заново создаёт НОВЫЙ пустой объект — другую ссылку.
 * `useEffect(() => setFilters({}), [presetFilters])` ниже видел
 * "изменившийся" presetFilters на каждом клике (сравнение по ссылке) и
 * тут же обнулял только что выбранный фильтр — на странице /catalog
 * (единственной, где presetFilters вообще не передаётся) выбор фильтра
 * сбрасывался мгновенно. Здесь — один и тот же объект на всё время жизни
 * модуля, ссылка стабильна между рендерами.
 */
const EMPTY_PRESET_FILTERS: Partial<ProductFilterOptions> = {}

function CatalogViewInner({ presetFilters = EMPTY_PRESET_FILTERS, pageTitle, pageSubtitle }: Props) {
  const locale = useLocale()
  const t = useT(locale)
  const searchParams = useSearchParams()
  const { data: categories } = useCategories(locale)
  const { data: facets } = useCatalogFacets()

  const [filters, setFilters] = useState<UserFilters>({})
  const [sidebarOpen, setSidebarOpen] = useState(false)
  /* 29.09.2026: раньше это поле было скрыто за отдельной кнопкой-лупой и
     раскрывалось внутри этой же панели — сама панель после этого уже не
     наезжала на другие блоки страницы (тот фикс от 23.09 был верным), но
     оставалась ВТОРАЯ, полностью отдельная панель поиска в шапке сайта
     (Header.tsx, своя лупа, свой выпадающий блок с саджестами) — тоже
     видимая на странице каталога и всплывающая ровно там же, где после
     скролла "прилипает" эта панель. Два независимых поисковых UI, один
     под другим, оба реагируют на клик по внешне одинаковой лупе — вот что
     владелец имел в виду под "стрёмно" и "проходят через другие вещи".
     Теперь тут не переключаемая, а ВСЕГДА видимая строка поиска — прямо
     рядом с кнопкой "Фильтры" в одном ряду, без анимации раскрытия.
     Лупа в шапке на страницах каталога эту же строку и использует (см.
     handleSearchIconClick в Header.tsx + catalogSearchSignal в
     ui-store.ts) — своей отдельной панели там на этих страницах больше
     не открывает, так что оверлапу неоткуда взяться. */
  const [searchDraft, setSearchDraft] = useState('')
  const [suggestionsVisible, setSuggestionsVisible] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const debouncedSearchDraft = useDebouncedValue(searchDraft, 300)
  const { data: suggestions } = useSearchSuggestions(debouncedSearchDraft, locale)
  const catalogSearchSignal = useUIStore(s => s.catalogSearchSignal)
  const [expandedSections, setExpanded] = useState<Record<string, boolean>>({
    category: true, brand: false, size: false, color: false, season: false, price: false,
  })

  useEffect(() => { setFilters({}) }, [presetFilters])

  // Лупа в шапке сайта (см. комментарий у searchDraft выше) — фокусирует
  // и подсвечивает это поле вместо того, чтобы открывать свою панель.
  // Пропускаем самый первый рендер (signal стартует с 0, эффект не должен
  // срабатывать до первого реального клика).
  const isFirstSignal = useRef(true)
  useEffect(() => {
    if (isFirstSignal.current) { isFirstSignal.current = false; return }
    toolbarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    searchInputRef.current?.focus()
  }, [catalogSearchSignal])

  // Поиск из шапки сайта приходит как ?q=... — читаем один раз на смену
  // URL и кладём в те же UserFilters, что и остальные фильтры сайдбара
  // (2026-07, фаза 1 п.1).
  useEffect(() => {
    const q = searchParams.get('q')
    setFilters(prev => (prev.search ?? '') === (q ?? '') ? prev : { ...prev, search: q ?? undefined })
    if (q) setSearchDraft(q)
  }, [searchParams])

  // Печатаем в searchDraft, а в фактический фильтр товаров кладём его
  // debounced-версию, чтобы не дёргать список на каждое нажатие клавиши.
  useEffect(() => {
    setFilters(prev => (prev.search ?? '') === debouncedSearchDraft ? prev : { ...prev, search: debouncedSearchDraft || undefined })
  }, [debouncedSearchDraft])

  // 2026-08-11: ?season=winter — нужно, чтобы ссылка "Смотреть всё" из
  // сезонной подборки на главной (см. useSeasonalCollection) реально
  // применяла фильтр, а не просто открывала обычный каталог. 'all' и
  // прочий мусор в URL игнорируем — это не валидный выбор для этого
  // конкретного одиночного фильтра (см. UserFilters.season).
  useEffect(() => {
    const raw = searchParams.get('season')
    const valid = raw === 'spring' || raw === 'summer' || raw === 'autumn' || raw === 'winter'
    if (valid) setFilters(prev => (prev.season === raw ? prev : { ...prev, season: raw }))
  }, [searchParams])

  // UI-фильтры конвертируются в формат, который понимает ProductService —
  // это единственное место, где происходит это сопоставление.
  const effectiveFilters: ProductFilterOptions = {
    ...presetFilters,
    categorySlug: filters.category,
    brands: filters.brand,
    sizes: filters.size,
    colors: filters.color,
    inStockOnly: filters.in_stock,
    isNew: 'isNew' in presetFilters ? presetFilters.isNew : filters.is_new,
    isSale: 'isSale' in presetFilters ? presetFilters.isSale : filters.is_sale,
    season: filters.season,
    minPrice: filters.price_min,
    maxPrice: filters.price_max,
    sort: filters.sort,
    search: filters.search,
  }

  const { data: products, isLoading, isLoadingMore, hasMore, loadMore, totalItems } = useProducts(locale, effectiveFilters)

  function toggleSection(key: string) {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }))
  }

  function toggleArrayFilter(field: 'brand' | 'size' | 'color', value: string) {
    setFilters(prev => {
      const arr = prev[field] || []
      return { ...prev, [field]: arr.includes(value) ? arr.filter(x => x !== value) : [...arr, value] }
    })
  }

  function clearFilters() { setFilters({}) }

  const activeCount = Object.values(filters).filter(v => v !== undefined && v !== '' && (Array.isArray(v) ? v.length > 0 : true)).length

  const SORT_OPTIONS = [
    { val: 'newest',     label: t.filters.newest },
    { val: 'popular',    label: t.filters.popular },
    { val: 'price_asc',  label: t.filters.priceAsc },
    { val: 'price_desc', label: t.filters.priceDesc },
  ]

  return (
    <div className="min-h-screen bg-[var(--white)]">

      {pageTitle && (
        <div className="wrapper pt-10 pb-2">
          <h1 className="font-serif text-3xl font-normal text-[var(--black)]">{pageTitle}</h1>
          {pageSubtitle && <p className="text-xs text-[var(--gray)] mt-2">{pageSubtitle}</p>}
        </div>
      )}

      <div ref={toolbarRef} className="border-b border-[var(--gray-border)] sticky top-14 bg-[var(--white)] z-30">
        <div className="wrapper py-3 flex items-center gap-3 sm:gap-4">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={t.filters.title}
            className="flex items-center gap-2 text-xs font-medium tracking-wider uppercase hover:opacity-60 transition-opacity flex-shrink-0"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="20" y2="12"/><line x1="12" y1="18" x2="20" y2="18"/>
            </svg>
            <span className="hidden sm:inline">{t.filters.title}</span>
            {activeCount > 0 && (
              <span className="bg-[var(--black)] text-[var(--white)] text-xs w-5 h-5 rounded-full flex items-center justify-center">{activeCount}</span>
            )}
          </button>

          {/* 29.09.2026: всегда видимое поле — рядом с "Фильтры" в одном
              ряду, как и просил владелец, без отдельной кнопки-переключателя.
              Подсказки — тот же компонент данных (useSearchSuggestions), что
              и в шапке, просто свой выпадающий список под этим полем. */}
          <div className="relative flex-1 min-w-0">
            <div className="flex items-center gap-2 border border-[var(--gray-border)] focus-within:border-[var(--black)] transition-colors px-3 py-2">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-[var(--gray)] flex-shrink-0"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
              <input
                ref={searchInputRef}
                value={searchDraft}
                onChange={(e) => { setSearchDraft(e.target.value); setSuggestionsVisible(true) }}
                onFocus={() => setSuggestionsVisible(true)}
                onBlur={() => setTimeout(() => setSuggestionsVisible(false), 150)}
                placeholder={t.common.search + '...'}
                className="flex-1 min-w-0 bg-transparent text-sm font-light focus:outline-none placeholder:text-[var(--gray)]"
              />
              {searchDraft && (
                <button type="button" onClick={() => setSearchDraft('')} aria-label="Clear" className="text-[var(--gray)] hover:text-[var(--black)] flex-shrink-0">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              )}
            </div>

            {suggestionsVisible && debouncedSearchDraft.trim().length >= 2 && suggestions && suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-[var(--white)] border border-[var(--gray-border)] shadow-lg z-40">
                {suggestions.map(p => (
                  <Link
                    key={p.id}
                    href={`/${locale}/product/${p.slug}`}
                    onMouseDown={() => { setSuggestionsVisible(false); setSearchDraft('') }}
                    className="flex items-center gap-3 py-2 px-3 hover:bg-[var(--gray-light)] transition-colors"
                  >
                    <div className="relative w-9 h-11 flex-shrink-0 bg-[var(--gray-light)] overflow-hidden">
                      <SafeImage src={p.primaryImageUrl} alt={p.name} fill sizes="36px" className="object-cover" />
                    </div>
                    <span className="flex-1 min-w-0 text-sm text-[var(--black)] truncate">{p.name}</span>
                    <span className="text-xs text-[var(--gray)] flex-shrink-0">{formatPrice(p.minPrice, locale)}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="wrapper pb-3 flex items-center justify-between gap-4 text-xs">
          <div>
            {activeCount > 0 && (
              <button onClick={clearFilters} className="text-[var(--gray)] underline underline-offset-2 hover:text-[var(--black)] transition-colors">
                {t.filters.clear} ({activeCount})
              </button>
            )}
          </div>
          <div className="flex items-center gap-4 flex-shrink-0">
            <span className="text-[var(--gray)]">
              {totalItems ?? products?.length ?? 0} {locale === 'ru' ? 'товаров' : locale === 'uz' ? 'mahsulot' : 'items'}
            </span>
            {/*
              14.10.2026 (сообщено владельцем 15.10): было `bg-transparent` — в
              закрытом виде незаметно (`<select>` и так лежит на панели с тем
              же `bg-[var(--white)]`), но всплывающий список опций рисует сам
              браузер СО СВОИМ фоном, не наследуя `bg-transparent` со страницы.
              `text-[var(--black)]` в тёмной теме становится почти белым
              (--black инвертируется в .dark, см. CLAUDE.md) — на светлом
              системном фоне списка получались белые буквы на белом. Явный
              `bg-[var(--white)]` ничего не меняет визуально в закрытом виде
              (тот же цвет, что и у панели под ним), но даёт браузеру цвет и
              для открытого списка — он тоже инвертируется вместе с темой.
            */}
            <select
              value={filters.sort || ''}
              aria-label={t.filters.sort}
              onChange={(e) => setFilters(p => ({ ...p, sort: (e.target.value as UserFilters['sort']) || undefined }))}
              className="font-medium tracking-wider uppercase bg-[var(--white)] border-none focus:outline-none cursor-pointer text-[var(--black)]"
            >
              <option value="">{t.filters.sort}</option>
              {SORT_OPTIONS.map(o => <option key={o.val} value={o.val}>{o.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/*
        Баг (2026-07-30): раньше это была inline-колонка шириной 224px
        внутри общего `flex` с сеткой товаров — на телефоне открытие
        фильтров сжимало сетку товаров в нечитаемую узкую полоску вместо
        нормальной шторки. Теперь — полноэкранная шторка с оверлеем, как
        у корзины (CartDrawer.tsx) — тот же, уже проверенный паттерн.
      */}
      <div
        className={`fixed inset-0 bg-black/40 z-40 transition-opacity duration-300 ${sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`fixed top-0 left-0 h-full w-full max-w-xs sm:max-w-sm bg-[var(--white)] z-50 overflow-y-auto
        transition-transform duration-300 ease-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>

        <div className="sticky top-0 bg-[var(--white)] flex items-center justify-between px-6 py-5 border-b border-[var(--gray-border)] z-10">
          <h2 className="text-sm font-medium tracking-widest uppercase">{t.filters.title}</h2>
          <button onClick={() => setSidebarOpen(false)} className="text-[var(--black)] hover:opacity-60 transition-opacity" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="px-6 space-y-0 divide-y divide-[var(--gray-border)]">

            {/* Категория */}
            <div>
              <button onClick={() => toggleSection('category')} className="w-full flex items-center justify-between py-4 text-sm font-medium tracking-wider uppercase">
                {locale === 'ru' ? 'Категория' : locale === 'uz' ? 'Kategoriya' : 'Category'}
                <span className="text-lg leading-none">{expandedSections.category ? '−' : '+'}</span>
              </button>
              {expandedSections.category && (
                <div className="pb-4 space-y-2">
                  {(!categories || categories.length === 0) && (
                    <p className="text-xs text-[var(--gray)]">Категории ещё не добавлены</p>
                  )}
                  {categories?.map(cat => (
                    <label key={cat.id} className="flex items-center gap-3 cursor-pointer group">
                      <span className={`w-4 h-4 border flex items-center justify-center transition-colors ${filters.category === cat.slug ? 'bg-[var(--ink)] border-[var(--ink)]' : 'border-[var(--gray)] group-hover:border-[var(--black)]'}`}>
                        {filters.category === cat.slug && <svg width="8" height="8" viewBox="0 0 10 10" fill="none"><path d="M1.5 5L4 7.5L8.5 2" stroke="white" strokeWidth="1.5" strokeLinecap="round"/></svg>}
                      </span>
                      <input
                        type="radio"
                        className="sr-only"
                        checked={filters.category === cat.slug}
                        onClick={() => { if (filters.category === cat.slug) setFilters(p => ({ ...p, category: undefined })) }}
                        onChange={() => setFilters(p => ({ ...p, category: cat.slug }))}
                      />
                      <span className="text-sm text-[var(--black)]">{cat.name}</span>
                      <span className="ml-auto text-xs text-[var(--gray)]">{cat.productCount.toLocaleString()}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Сезон — одиночный выбор, как категория (клик по уже выбранному снимает фильтр) */}
            <div>
              <button onClick={() => toggleSection('season')} className="w-full flex items-center justify-between py-4 text-sm font-medium tracking-wider uppercase">
                {t.filters.season}
                <span className="text-lg leading-none">{expandedSections.season ? '−' : '+'}</span>
              </button>
              {expandedSections.season && (
                <div className="pb-4 flex flex-wrap gap-2">
                  {(['spring', 'summer', 'autumn', 'winter'] as const).map(season => {
                    const active = filters.season === season
                    return (
                      <button
                        key={season}
                        onClick={() => setFilters(p => ({ ...p, season: active ? undefined : season }))}
                        className={`px-3.5 py-2 text-xs font-medium border transition-all duration-150
                          ${active ? 'bg-[var(--ink)] text-white border-[var(--ink)]' : 'border-[var(--gray-border)] text-[var(--black)] hover:border-[var(--black)]'}`}
                      >
                        {t.seasons[season]}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Бренд */}
            <div>
              <button onClick={() => toggleSection('brand')} className="w-full flex items-center justify-between py-4 text-sm font-medium tracking-wider uppercase">
                {t.filters.brand}
                <span className="text-lg leading-none">{expandedSections.brand ? '−' : '+'}</span>
              </button>
              {expandedSections.brand && (
                <div className="pb-4 space-y-2">
                  {(facets?.brands ?? []).map(brand => {
                    const checked = (filters.brand || []).includes(brand)
                    return (
                      <label key={brand} className="flex items-center gap-3 cursor-pointer group">
                        <span className={`w-4 h-4 border flex items-center justify-center transition-colors ${checked ? 'bg-[var(--ink)] border-[var(--ink)]' : 'border-[var(--gray)] group-hover:border-[var(--black)]'}`}>
                          {checked && <svg width="8" height="8" viewBox="0 0 10 10" fill="none"><path d="M1.5 5L4 7.5L8.5 2" stroke="white" strokeWidth="1.5" strokeLinecap="round"/></svg>}
                        </span>
                        <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggleArrayFilter('brand', brand)} />
                        <span className="text-sm text-[var(--black)]">{brand}</span>
                      </label>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Размер */}
            <div>
              <button onClick={() => toggleSection('size')} className="w-full flex items-center justify-between py-4 text-sm font-medium tracking-wider uppercase">
                {t.filters.size}
                <span className="text-lg leading-none">{expandedSections.size ? '−' : '+'}</span>
              </button>
              {expandedSections.size && (
                <div className="pb-4 flex flex-wrap gap-2">
                  {(facets?.sizes ?? []).map(size => {
                    const active = (filters.size || []).includes(size)
                    return (
                      <button
                        key={size}
                        onClick={() => toggleArrayFilter('size', size)}
                        className={`min-w-[44px] px-2.5 py-2 text-xs font-medium border transition-all duration-150
                          ${active ? 'bg-[var(--ink)] text-white border-[var(--ink)]' : 'border-[var(--gray-border)] text-[var(--black)] hover:border-[var(--black)]'}`}
                      >
                        {size}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Цвет */}
            <div>
              <button onClick={() => toggleSection('color')} className="w-full flex items-center justify-between py-4 text-sm font-medium tracking-wider uppercase">
                {t.filters.color}
                <span className="text-lg leading-none">{expandedSections.color ? '−' : '+'}</span>
              </button>
              {expandedSections.color && (
                <div className="pb-4 flex flex-wrap gap-3">
                  {(facets?.colors ?? []).map(c => {
                    const active = (filters.color || []).includes(c.name)
                    return (
                      <button
                        key={c.name}
                        title={c.name}
                        onClick={() => toggleArrayFilter('color', c.name)}
                        className={`relative w-8 h-8 rounded-full border-2 transition-all ${active ? 'border-[var(--black)] scale-110' : 'border-transparent hover:border-[var(--gray)]'}`}
                        style={{ background: c.hex }}
                      >
                        {active && (
                          <span className="absolute inset-0 flex items-center justify-center">
                            <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M1.5 5L4 7.5L8.5 2" stroke={isLightColor(c.hex) ? '#000' : 'white'} strokeWidth="1.5" strokeLinecap="round"/></svg>
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Цена */}
            <div className="border-b border-[var(--gray-border)]">
              <button onClick={() => toggleSection('price')} className="w-full flex items-center justify-between py-4 text-sm font-medium tracking-wider uppercase">
                <span>{t.filters.price}</span>
                <span className="text-lg leading-none">{expandedSections.price ? '−' : '+'}</span>
              </button>
              {expandedSections.price && (
                <div className="pb-4 flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder={t.filters.priceFrom}
                    value={filters.price_min ?? ''}
                    onChange={(e) => setFilters(p => ({ ...p, price_min: e.target.value ? Number(e.target.value) : undefined }))}
                    className="w-full text-sm px-3 py-2.5 border border-[var(--gray-border)] focus:outline-none focus:border-[var(--black)]"
                  />
                  <span className="text-[var(--gray)]">—</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder={t.filters.priceTo}
                    value={filters.price_max ?? ''}
                    onChange={(e) => setFilters(p => ({ ...p, price_max: e.target.value ? Number(e.target.value) : undefined }))}
                    className="w-full text-sm px-3 py-2.5 border border-[var(--gray-border)] focus:outline-none focus:border-[var(--black)]"
                  />
                </div>
              )}
            </div>

            {/* Тогглы */}
            <div className="py-4 space-y-3">
              {[
                { key: 'in_stock' as const, label: t.filters.inStock, show: true },
                { key: 'is_new' as const,   label: t.product.new, show: !('isNew' in presetFilters) },
                { key: 'is_sale' as const,  label: locale === 'ru' ? 'Со скидкой' : locale === 'uz' ? 'Chegirmali' : 'On Sale', show: !('isSale' in presetFilters) },
              ].filter(item => item.show).map(({ key, label }) => (
                <label key={key} className="flex items-center justify-between cursor-pointer">
                  <span className="text-sm">{label}</span>
                  {/* 27.09.2026: приведено к тому же явному паттерну, что и
                      тумблер в SettingsView.tsx (track w-11 h-6, left-0.5,
                      translate-x-5/-0) — плюс добавлен flex-shrink-0,
                      которого тут не было: этот тумблер, в отличие от
                      settings-версии, сидит в `flex justify-between` рядом
                      с текстовым лейблом без явной ширины, и без
                      flex-shrink-0 при длинной строке (напр. "Chegirmali"
                      на узком экране) трек мог сжаться уже браузером, а
                      ползунок внутри — остаться со старым фиксированным
                      translate и вылезти за пределы уже суженного трека. */}
                  <button
                    role="switch"
                    aria-checked={!!filters[key]}
                    onClick={() => setFilters(p => ({ ...p, [key]: !p[key] }))}
                    className={`w-11 h-6 rounded-full transition-colors duration-200 relative flex-shrink-0 ${filters[key] ? 'bg-[var(--ink)]' : 'bg-[var(--gray-border)]'}`}
                  >
                    <span className={`absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${filters[key] ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </label>
              ))}
            </div>
        </div>

        {/* Кнопка "Показать товары" — закрывает шторку, применённые фильтры уже видны на сетке под ней */}
        <div className="sticky bottom-0 bg-[var(--white)] border-t border-[var(--gray-border)] px-6 py-4">
          <button onClick={() => setSidebarOpen(false)} className="btn-black w-full text-center">
            {locale === 'ru' ? 'Показать товары' : locale === 'uz' ? "Mahsulotlarni ko'rsatish" : 'Show results'}
          </button>
        </div>
      </aside>

      <div className="wrapper py-8">
        <div className="flex-1 min-w-0">
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <div className="aspect-[3/4] skeleton" />
                  <div className="h-3 w-1/2 skeleton" />
                  <div className="h-3 w-3/4 skeleton" />
                </div>
              ))}
            </div>
          ) : !products || products.length === 0 ? (
            <div className="py-24 text-center">
              <p className="text-sm text-[var(--gray)] mb-4">{t.common.noResults}</p>
              {activeCount > 0 && (
                <button onClick={clearFilters} className="btn-outline py-2.5 px-6 text-sm">{t.filters.clear}</button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10 stagger-children">
                {products.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 8} />)}
              </div>
              {hasMore && (
                <div className="mt-10 text-center">
                  <button
                    onClick={loadMore}
                    disabled={isLoadingMore}
                    className="btn-outline py-3 px-8 text-sm disabled:opacity-50"
                  >
                    {isLoadingMore
                      ? t.common.loading
                      : t.common.loadMore}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function CatalogViewSkeleton() {
  return (
    <div className="min-h-screen">
      <div className="wrapper py-10">
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] skeleton" />
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * 2026-07, фаза 1 п.1 (поиск): CatalogViewInner читает ?q= через
 * useSearchParams() — Next.js требует Suspense-границу вокруг любого
 * потребителя этого хука при статической генерации, иначе сборка падает
 * с "should be wrapped in a suspense boundary" на всех страницах каталога
 * (/catalog, /catalog/[category], /new, /sale). Обёртка здесь, а не в
 * каждом page.tsx — 4 вызывающих файла остаются без изменений.
 */
export default function CatalogView(props: Props) {
  return (
    <Suspense fallback={<CatalogViewSkeleton />}>
      <CatalogViewInner {...props} />
    </Suspense>
  )
}
