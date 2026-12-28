'use client'
import { createContext, useContext, useEffect, useMemo } from 'react'
import { useSiteTheme } from '@/hooks/useSiteTheme'
import { resolveKit } from '@/lib/decor/kits'
import type { Kit } from '@/lib/decor/types'

/**
 * Один источник правды об оформлении сайта на всю страницу: шапка, первый
 * экран, подвал и падающие частицы читают ОДИН результат, а не делают по
 * запросу `/site-theme` каждый. Здесь же — опрос раз в минуту (открытая вкладка
 * сама узнаёт о смене сезона/праздника в админке) и пауза всех анимаций, когда
 * вкладка в фоне.
 */
const THEME_POLL_INTERVAL_MS = 60_000

type ThemeData = ReturnType<typeof useSiteTheme>['theme']

interface DecorState {
  theme: ThemeData
  kit: Kit | null
}

const DecorContext = createContext<DecorState>({ theme: null, kit: null })

export function DecorProvider({ children }: { children: React.ReactNode }) {
  const { theme, refetch } = useSiteTheme()

  useEffect(() => {
    const id = setInterval(() => { refetch() }, THEME_POLL_INTERVAL_MS)
    return () => clearInterval(id)
  }, [refetch])

  useEffect(() => {
    const root = document.documentElement
    const sync = () => {
      if (document.hidden) root.setAttribute('data-decor-paused', '')
      else root.removeAttribute('data-decor-paused')
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      root.removeAttribute('data-decor-paused')
    }
  }, [])

  const season = theme?.activeSeason
  const holidayKey = theme?.activeHoliday?.key
  const kit = useMemo(
    () => (season ? resolveKit({ activeSeason: season, activeHoliday: theme?.activeHoliday ?? null }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [season, holidayKey]
  )

  const value = useMemo(() => ({ theme, kit }), [theme, kit])
  return <DecorContext.Provider value={value}>{children}</DecorContext.Provider>
}

export function useDecor(): DecorState {
  return useContext(DecorContext)
}
