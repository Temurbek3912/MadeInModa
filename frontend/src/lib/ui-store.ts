import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Locale } from '@/core/domain'

/**
 * UI-состояние интерфейса: тема, открыта ли корзина/мобильное меню,
 * и запомненное предпочтение языка (используется ТОЛЬКО для редиректа
 * с "/" на "/{locale}" при первом визите — см. middleware.ts).
 *
 * Текущий язык страницы определяется URL-сегментом (useLocale hook),
 * а НЕ этим стором — нельзя "переключить язык" без навигации на другой
 * URL, иначе каждая языковая версия не будет индексироваться отдельно.
 */
interface UIState {
  preferredLocale: Locale | null
  theme: 'light' | 'dark'
  navOpen: boolean
  cartOpen: boolean
  /**
   * 29.09.2026: раньше клик по лупе в шапке ВСЕГДА открывал собственную
   * плавающую панель поиска шапки (`absolute top-full` в Header.tsx) —
   * даже когда пользователь уже находится на /catalog и там же, чуть
   * ниже шапки, есть свой блок фильтров+поиска. Два независимых поисковых
   * UI, оба на всю ширину экрана, друг под другом — то, что владелец
   * описал как "стрёмно" и "проходят через другие вещи". На страницах
   * каталога лупа шапки теперь вместо этого шлёт сюда сигнал
   * (инкремент счётчика — счётчик, а не bool, чтобы сработало и повторное
   * нажатие) — CatalogView его ловит и просто прокручивает/фокусирует
   * СВОЁ поле поиска, которое уже стоит рядом с "Фильтры" в одном ряду.
   * Не persist-ится (см. partialize ниже) — одноразовый сигнал, не
   * настройка, незачем переживать перезагрузку страницы.
   */
  catalogSearchSignal: number
  setPreferredLocale: (l: Locale) => void
  setTheme: (t: 'light' | 'dark') => void
  toggleNav: () => void
  toggleCart: (v?: boolean) => void
  focusCatalogSearch: () => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      preferredLocale: null,
      theme: 'light',
      navOpen: false,
      cartOpen: false,
      catalogSearchSignal: 0,
      setPreferredLocale: (preferredLocale) => set({ preferredLocale }),
      setTheme: (theme) => set({ theme }),
      toggleNav: () => set((s) => ({ navOpen: !s.navOpen })),
      toggleCart: (v) => set((s) => ({ cartOpen: v ?? !s.cartOpen })),
      focusCatalogSearch: () => set((s) => ({ catalogSearchSignal: s.catalogSearchSignal + 1 })),
    }),
    { name: 'moda_ui', partialize: (s) => ({ preferredLocale: s.preferredLocale, theme: s.theme }) }
  )
)
