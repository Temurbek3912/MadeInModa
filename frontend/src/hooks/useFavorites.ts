'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useCallback, useEffect } from 'react'
import { FavoriteService } from '@/core/services'
import { useAnonymousId } from '@/hooks/shared/useAnonymousId'
import { useCustomerAuth, getCurrentCustomerId } from '@/hooks/useCustomerAuth'

interface FavoritesUIState {
  productIds: string[]
  /** Для какого покупателя список уже загружен с сервера. НЕ сохраняется в localStorage (см. `partialize`). */
  loadedFor: string | null
  setLoaded: (ids: string[], forId: string) => void
  setProductIds: (ids: string[]) => void
}

/** Тот же состав в том же порядке — тогда сохраняем прежний массив, и подписчики не перерисовываются зря. */
function sameIds(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i])
}

const useFavoritesUIStore = create<FavoritesUIState>()(
  persist(
    (set, get) => ({
      productIds: [],
      loadedFor: null,
      setLoaded: (ids, forId) => set({ productIds: sameIds(get().productIds, ids) ? get().productIds : ids, loadedFor: forId }),
      setProductIds: (productIds) => set({ productIds }),
    }),
    {
      name: 'moda_favorites_cache',
      // Раньше сохранялось всё состояние (функции в JSON не попадают, то есть по факту — один `productIds`).
      // Теперь в состоянии появился `loadedFor`; без `partialize` он тоже уехал бы в localStorage и после
      // перезагрузки страницы выглядел бы «уже загружено» — список с сервера так и не был бы запрошен.
      partialize: (s) => ({ productIds: s.productIds }),
    }
  )
)

/**
 * 05.11.2026: список избранного грузится ОДИН раз на покупателя, а не из каждого компонента, который вызвал хук.
 *
 * Раньше каждый `useFavorites()` сам запускал эффект с запросом `/favorites/<id>` — а хук вызывала и каждая
 * карточка товара. На главной с ~30 карточками это было 42 одинаковых запроса к серверу (в каталоге 25, на странице
 * товара 6), и каждый ответ перезаписывал общий стор, из-за чего перерисовывались ВСЕ карточки сразу
 * (≈30 × 30 перерисовок за загрузку страницы). Теперь на «кто» (анонимный id устройства или вошедший покупатель)
 * приходится один запрос; вход/выход меняет «кто» — и список загружается заново.
 */
let loadingFor: string | null = null

async function ensureFavoritesLoaded(effectiveId: string, customerId: string | null, anonymousId: string): Promise<void> {
  if (loadingFor === effectiveId) return
  loadingFor = effectiveId
  try {
    if (customerId) await migrateAnonymousFavoritesToAccount(anonymousId, customerId)
    const ids = await FavoriteService.listForCustomer(effectiveId)
    // Пока шёл запрос, покупатель мог выйти/войти — устаревший ответ не записываем.
    if (loadingFor === effectiveId) useFavoritesUIStore.getState().setLoaded(ids, effectiveId)
  } catch {
    // Сбой сети/сервера: оставляем закэшированный список и позволяем следующему монтированию повторить попытку.
    if (loadingFor === effectiveId) loadingFor = null
  }
}

function currentEffectiveId(): string {
  return getCurrentCustomerId() ?? useAnonymousId.getState().anonymousId
}

/**
 * Переключить избранное для текущего покупателя. Не хук: берёт «кто сейчас» и актуальный список в момент
 * вызова, а не из замыкания устаревшего рендера — поэтому быстрые подряд нажатия на разные сердечки не затирают
 * друг друга.
 */
export async function toggleFavorite(productId: string): Promise<boolean> {
  const isNowFavorite = await FavoriteService.toggle(currentEffectiveId(), productId)
  const { productIds, setProductIds } = useFavoritesUIStore.getState()
  const without = productIds.filter(id => id !== productId)
  setProductIds(isNowFavorite ? [...without, productId] : without)
  return isNowFavorite
}

/**
 * Для карточки товара: «товар в избранном?». Подписка с селектором — карточка перерисовывается, только если
 * изменился ответ именно про неё (а не при любом изменении списка), и сама ничего не загружает: список подтягивает
 * хук `useFavorites()` в шапке сайта, она есть на каждой странице.
 */
export function useIsFavorite(productId: string): boolean {
  return useFavoritesUIStore(s => s.productIds.includes(productId))
}

export function useFavorites() {
  const { anonymousId } = useAnonymousId()
  const { customer } = useCustomerAuth()
  // 2026-07: вошедший покупатель — реальный customerId вместо анонимного
  // UUID устройства. Backend не делает различия (customer_id как был
  // просто UUID-колонкой без FK, так и остался — см. волну переноса favorite/
  // review на реальные аккаунты) — переключение прозрачно для API.
  const customerId = customer?.id ?? null
  const effectiveId = customerId ?? anonymousId
  const productIds = useFavoritesUIStore(s => s.productIds)
  const loadedFor = useFavoritesUIStore(s => s.loadedFor)

  useEffect(() => {
    void ensureFavoritesLoaded(effectiveId, customerId, anonymousId)
  }, [effectiveId, customerId, anonymousId])

  const toggle = useCallback((productId: string) => toggleFavorite(productId), [])
  const has = useCallback((productId: string) => productIds.includes(productId), [productIds])

  return { productIds, isLoading: loadedFor !== effectiveId, toggle, has }
}

/**
 * Перенос анонимного избранного (device UUID) на реальный аккаунт при
 * первом входе. НЕ вызывает toggle() вслепую для каждого анонимного
 * товара — toggle ПЕРЕКЛЮЧАЕТ, а не добавляет: если товар уже в реальном
 * избранном (например, добавлен раньше с другого устройства), слепой
 * toggle() его бы убрал. Мигрируем только то, чего в реальном списке ещё нет.
 */
async function migrateAnonymousFavoritesToAccount(anonymousId: string, customerId: string): Promise<void> {
  try {
    const [anonymousFavorites, realFavorites] = await Promise.all([
      FavoriteService.listForCustomer(anonymousId),
      FavoriteService.listForCustomer(customerId),
    ])
    const toMigrate = anonymousFavorites.filter(id => !realFavorites.includes(id))
    await Promise.all(toMigrate.map(productId => FavoriteService.toggle(customerId, productId)))
  } catch {
    // Перенос — best-effort: не должен блокировать вход, если что-то пошло не так.
  }
}
