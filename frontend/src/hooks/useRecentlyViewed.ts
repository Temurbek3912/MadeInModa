'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const MAX_ITEMS = 12

interface RecentlyViewedState {
  productIds: string[]
  addProduct: (id: string) => void
}

/**
 * 2026-08-02: раньше не существовало вообще. Чисто клиентская функция —
 * не нужен backend (не критично для бизнеса, кому конкретно что смотрел,
 * не нужна синхронизация между устройствами) — тот же принцип, по
 * которому в этом проекте уже хранится тема и кэш избранного.
 */
export const useRecentlyViewed = create<RecentlyViewedState>()(
  persist(
    (set, get) => ({
      productIds: [],
      addProduct: (id) => {
        const current = get().productIds.filter(existing => existing !== id)
        set({ productIds: [id, ...current].slice(0, MAX_ITEMS) })
      },
    }),
    { name: 'moda_recently_viewed' }
  )
)
