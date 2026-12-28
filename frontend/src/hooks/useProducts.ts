'use client'
import { useCallback, useEffect, useState } from 'react'
import { useAsync } from './shared/useAsync'
import { ProductService } from '@/core/services'
import { isLocalMode } from '@/core/repositories/RepositoryFactory'
import type { Locale, Season } from '@/core/domain'
import { getPreviousSeason } from '@/core/domain'
import { useSiteTheme } from './useSiteTheme'
import type { ProductCreateInput, ProductUpdateInput, ProductFilters } from '@/core/repositories/interfaces'
import type { ProductDTO, ProductSummaryDTO } from '@/core/dto/ProductDTO'

/** Публичное имя сохранено ради обратной совместимости вызывающих компонентов — это тот же ProductFilters. */
export type ProductFilterOptions = ProductFilters

/**
 * Реальные бренды/цвета/размеры каталога (2026-07, фаза 1 п.5 бэклога) —
 * для фильтров каталога (CatalogView) и бегущей строки брендов на главной
 * (BrandsSection). Без параметра locale — имя бренда/цвета в этой модели
 * данных не переводится (одна строка на товар/вариант, а не Translation<T>),
 * так было и раньше в захардкоженных demo-списках, это не новое поведение.
 */
export function useCatalogFacets() {
  return useAsync(() => ProductService.getCatalogFacets(), [])
}

/**
 * Список товаров для каталога с фильтрами и реальной серверной пагинацией
 * (волна 2 интеграции, 2026-07) — раньше грузил весь отфильтрованный
 * каталог сразу, теперь запрашивает по одной странице (`pageSize`) и
 * даёт `loadMore()` для дозагрузки следующей. Сбрасывается на страницу 1
 * при смене locale/filters/pageSize.
 *
 * `isLoading` — только для первой загрузки/смены фильтров (показывать
 * скелетон), `isLoadingMore` — отдельно для нажатия «Показать ещё»,
 * чтобы уже показанные товары не исчезали с экрана на время дозагрузки.
 */
export function useProducts(locale: Locale, filters: ProductFilterOptions = {}, pageSize = 24) {
  const filtersKey = JSON.stringify(filters)

  const [items, setItems] = useState<ProductSummaryDTO[]>([])
  const [page, setPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    setIsLoading(true)
    setError(null)
    ProductService.listFiltered(locale, filters, 1, pageSize)
      .then(result => {
        if (!mounted) return
        setItems(result.items)
        setPage(result.page)
        setTotalItems(result.totalItems)
        setTotalPages(result.totalPages)
        setIsLoading(false)
      })
      .catch((err: unknown) => {
        if (!mounted) return
        setError(err instanceof Error ? err.message : 'Не удалось загрузить товары')
        setIsLoading(false)
      })
    return () => { mounted = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, filtersKey, pageSize])

  const loadMore = useCallback(async () => {
    if (page >= totalPages) return
    setIsLoadingMore(true)
    try {
      const result = await ProductService.listFiltered(locale, filters, page + 1, pageSize)
      setItems(prev => [...prev, ...result.items])
      setPage(result.page)
      setTotalItems(result.totalItems)
      setTotalPages(result.totalPages)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить товары')
    } finally {
      setIsLoadingMore(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, filtersKey, pageSize, page, totalPages])

  return {
    data: items,
    isLoading,
    isLoadingMore,
    error,
    totalItems,
    hasMore: page < totalPages,
    loadMore,
  }
}

/**
 * Один товар по slug — для страницы товара.
 *
 * 31.10.2026: `initialData` — товар, который сервер уже получил в `page.tsx` (для метаданных и
 * JSON-LD). Раньше браузер запрашивал его второй раз, пока показывал серый каркас: фото (LCP)
 * начинало грузиться только после скриптов И ответа API, а замена каркаса содержимым сдвигала
 * страницу (CLS 0.86). Теперь страница отдаётся сервером сразу с товаром.
 *   • режим api — серверный ответ свежий, повторного запроса нет;
 *   • режим local (офлайн-демо на localStorage) — сервер видит только исходные demo-данные, а
 *     правки владельца лежат в браузере, поэтому браузер тихо перечитывает товар и подменяет
 *     серверный (без каркаса: пока ответа нет, показывается то, что пришло с сервера).
 * Серверные данные берутся, только если они именно для этого slug и языка.
 */
export function useProduct(slug: string, locale: Locale, initialData?: ProductDTO | null) {
  const key = `${locale}/${slug}`
  const seed = initialData && initialData.slug === slug && initialData.locale === locale ? initialData : null
  const hasSeed = seed !== null
  const needsFetch = !hasSeed || isLocalMode()

  const [fetched, setFetched] = useState<{ key: string; data: ProductDTO | null; error: string | null } | null>(null)

  useEffect(() => {
    if (!needsFetch) return
    let mounted = true
    ProductService.getBySlug(slug, locale)
      .then(data => { if (mounted) setFetched({ key, data, error: null }) })
      .catch((err: unknown) => {
        // Есть серверные данные — не заменяем их ошибкой; нет — показываем «не найдено», как раньше.
        if (mounted && !hasSeed) {
          setFetched({ key, data: null, error: err instanceof Error ? err.message : 'Произошла ошибка загрузки данных' })
        }
      })
    return () => { mounted = false }
  }, [key, slug, locale, needsFetch, hasSeed])

  // Ответ браузера относится к ДРУГОМУ товару/языку (быстрая смена страницы) — не показываем его.
  const fresh = fetched && fetched.key === key ? fetched : null
  return {
    data: fresh ? fresh.data : seed,
    isLoading: !hasSeed && !fresh,
    error: fresh ? fresh.error : null,
  }
}

/**
 * Похожие товары — отдельный хук, т.к. требует уже загруженный product.
 * Запрашивает небольшую страницу (8 товаров), а не весь каталог — этого
 * достаточно, чтобы после исключения текущего товара осталось 4.
 */
/**
 * 2026-08-02: баг — categoryId принимался как параметр, но никогда не
 * передавался в фильтр (`listFiltered(locale, {}, ...)` — пустой объект
 * фильтров). "Похожие товары" на самом деле показывали произвольные
 * товары из ВСЕГО каталога, не из той же категории — для покупателя,
 * листающего платья, среди "похожих" могли оказаться сумки или обувь.
 * Теперь фильтруется по categorySlug (второй параметр — именно slug,
 * не id, см. ProductFilterOptions.category / ApiProductRepository.ts).
 */
/**
 * 2026-08-11, фаза "сезоны": `season` — сезон САМОГО товара (не активный
 * сезон сайта — "похоже на то, что вы смотрите" естественно означает "та
 * же категория, тот же сезон, что у ЭТОГО товара", а не у витрины в
 * целом). `undefined`/`'all'` — прежнее поведение без учёта сезона.
 * Иначе: сначала тот же сезон (фильтр `season` в ProductFilters уже сам
 * включает 'all'-товары как совместимые), не хватило до 4 — добор
 * предыдущим сезоном в ротации (getPreviousSeason), всё ещё не хватило —
 * категория целиком без фильтра. Лучше показать что-то похожее не совсем
 * того сезона, чем пустую секцию.
 */
export function useRelatedProducts(
  productId: string | null,
  categorySlug: string | null | undefined,
  locale: Locale,
  season?: Season
) {
  return useAsync(async () => {
    if (!productId || !categorySlug) return []
    const category = categorySlug

    async function fetchExcluding(seenIds: Set<string>, seasonFilter?: Season, need = 4) {
      if (need <= 0) return [] as ProductSummaryDTO[]
      const page = await ProductService.listFiltered(locale, { categorySlug: category, season: seasonFilter }, 1, 8)
      const fresh: ProductSummaryDTO[] = []
      for (const p of page.items) {
        if (fresh.length >= need) break
        if (p.id !== productId && !seenIds.has(p.id)) fresh.push(p)
      }
      return fresh
    }

    if (!season || season === 'all') {
      return fetchExcluding(new Set(), undefined, 4)
    }

    const seen = new Set<string>()
    const result: ProductSummaryDTO[] = []

    for (const s of [season, getPreviousSeason(season), undefined] as const) {
      if (result.length >= 4) break
      for (const p of await fetchExcluding(seen, s, 4 - result.length)) {
        seen.add(p.id)
        result.push(p)
      }
    }
    return result
  }, [productId, categorySlug, locale, season])
}

/**
 * 2026-08-11, "также покупают с этим" (НАСТОЯЩАЯ версия на истории
 * заказов, по запросу владельца — не путать с useRelatedProducts выше,
 * та же категория). Пустой массив — нормальный, ожидаемый исход для
 * товара без достаточной истории совместных покупок (новый магазин/новый
 * товар) — ProductPageClient.tsx просто не рендерит секцию в этом случае,
 * это не ошибка загрузки.
 */
export function useAlsoBoughtProducts(productId: string | null, locale: Locale) {
  return useAsync(async () => {
    if (!productId) return []
    return ProductService.getAlsoBought(productId, locale)
  }, [productId, locale])
}

/**
 * 2026-08-11, фаза "сезоны" (B3): подборка для главной, привязанная к
 * АКТИВНОМУ СЕЗОНУ САЙТА (в отличие от useRelatedProducts выше, который
 * смотрит на сезон конкретного товара). В режиме "Оригинал" (activeSeason
 * === 'all') возвращает `products: null` — секция на главной не
 * рендерится вовсе, показывать "сезонную" подборку без активного сезона
 * бессмысленно (см. HomePageClient.tsx). Fallback на предыдущий сезон —
 * та же логика и то же основание, что и в useRelatedProducts выше.
 *
 * 08.11.2026 — `isLoading` теперь учитывает кадр «сезон уже пришёл, загрузка подборки ещё не началась». `useAsync`
 * запускает загрузку в эффекте, поэтому после прихода темы один кадр были одновременно `themeLoading=false` и
 * `productsLoading=false`: главная считала верх загруженным, рисовала «Новые поступления» и тут же (эффект → `isLoading=true`)
 * прятала их обратно под резерв высоты, а потом показывала снова — под первым экраном «мигала» полоска (CLS 0.05 при
 * медленной сети и CPU ×4). Данные теперь помечены сезоном, для которого загружены (`forSeason`), и пока он не совпал с
 * текущим — это загрузка. При ошибке загрузки флаг не ставится (иначе главная вечно ждала бы подборку).
 */
export function useSeasonalCollection(locale: Locale, targetCount = 8) {
  const { theme, isLoading: themeLoading } = useSiteTheme()
  const season = theme?.activeSeason
  const seasonActive = !!season && season !== 'all'

  const { data, isLoading: productsLoading, error } = useAsync(async () => {
    if (!seasonActive || !season) return { forSeason: null, items: null as ProductSummaryDTO[] | null }
    const seen = new Set<string>()
    const result: ProductSummaryDTO[] = []
    for (const s of [season, getPreviousSeason(season)] as const) {
      if (result.length >= targetCount) break
      const page = await ProductService.listFiltered(locale, { season: s, sort: 'popular' }, 1, targetCount)
      for (const p of page.items) {
        if (result.length >= targetCount) break
        if (!seen.has(p.id)) {
          seen.add(p.id)
          result.push(p)
        }
      }
    }
    return { forSeason: season, items: result as ProductSummaryDTO[] | null }
  }, [locale, season, targetCount])

  const seasonDataPending = seasonActive && !error && data?.forSeason !== season

  return { products: data?.items ?? null, season, isLoading: themeLoading || productsLoading || seasonDataPending }
}

/** Все товары для админки (включая draft/archived). */
export function useAdminProducts() {
  return useAsync(() => ProductService.listAllForAdmin(), [])
}

interface MutationState {
  isSubmitting: boolean
  error: string | null
}

export function useCreateProduct() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const createProduct = useCallback(async (input: ProductCreateInput) => {
    setState({ isSubmitting: true, error: null })
    try {
      const product = await ProductService.create(input)
      setState({ isSubmitting: false, error: null })
      return product
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось создать товар'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { createProduct, ...state }
}

export function useUpdateProduct() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const updateProduct = useCallback(async (id: string, input: ProductUpdateInput) => {
    setState({ isSubmitting: true, error: null })
    try {
      const product = await ProductService.update(id, input)
      setState({ isSubmitting: false, error: null })
      return product
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось сохранить изменения'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { updateProduct, ...state }
}

export function useDeleteProduct() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const deleteProduct = useCallback(async (id: string) => {
    setState({ isSubmitting: true, error: null })
    try {
      await ProductService.remove(id)
      setState({ isSubmitting: false, error: null })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось удалить товар'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { deleteProduct, ...state }
}

export function useDuplicateProduct() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const duplicateProduct = useCallback(async (id: string) => {
    setState({ isSubmitting: true, error: null })
    try {
      const product = await ProductService.duplicate(id)
      setState({ isSubmitting: false, error: null })
      return product
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось дублировать товар'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { duplicateProduct, ...state }
}

/** Товары по списку id (для избранного) — перезагружается при изменении productIds/locale. */
export function useProductsByIds(productIds: string[], locale: Locale) {
  return useAsync(() => ProductService.getByIds(productIds, locale), [JSON.stringify(productIds), locale])
}

/**
 * Точечное изменение остатка ОДНОГО варианта — используется кнопками +1/-1/+5/-5
 * прямо в плитке товара в админке, без открытия формы редактирования.
 */
export function useAdjustVariantStock() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const adjustStock = useCallback(async (productId: string, variantId: string, newStock: number) => {
    setIsSubmitting(true)
    setError(null)
    try {
      const product = await ProductService.adjustVariantStock(productId, variantId, Math.max(0, newStock))
      setIsSubmitting(false)
      return product
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось изменить остаток'
      setError(message)
      setIsSubmitting(false)
      throw err
    }
  }, [])

  return { adjustStock, isSubmitting, error }
}

/**
 * 2026-08-02: раньше поиск в шапке умел только одно — по Enter уводил на
 * `/catalog?q=...` с полным списком результатов. Никаких подсказок на
 * ходу не было, хотя backend/ProductFilters.search для этого уже были —
 * не хватало только вызова с коротким page_size прямо во время ввода.
 * Debounce и минимальную длину запроса делает вызывающий компонент
 * (Header.tsx) через useDebouncedValue — этот хук просто ничего не грузит,
 * если query пустой/короткий.
 */
export function useSearchSuggestions(query: string, locale: Locale) {
  return useAsync(async () => {
    const trimmed = query.trim()
    if (trimmed.length < 2) return []
    const result = await ProductService.listFiltered(locale, { search: trimmed }, 1, 5)
    return result.items
  }, [query, locale])
}
