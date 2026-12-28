'use client'
import { useEffect, useState, useCallback } from 'react'

export type CookieConsent = 'accepted' | 'declined'

const STORAGE_KEY = 'cookie-consent'

/**
 * 2026-08-02: раньше GA4/Яндекс.Метрика (см. Analytics.tsx) грузились
 * сразу и безусловно, если заданы ID в .env — без единого баннера
 * согласия. Теперь аналитика включается только после явного согласия.
 *
 * Состояние сознательно тройное, а не просто CookieConsent | null:
 * - `undefined` — компонент ещё не смонтировался на клиенте (SSR или
 *   первый рендер) — ничего не решаем, чтобы не было расхождения
 *   серверной/клиентской разметки (тот же приём, что и в Header.tsx для темы).
 * - `null` — смонтировались, в localStorage ничего не сохранено — нужно
 *   показать баннер.
 * - `'accepted' | 'declined'` — решение уже сохранено раньше.
 */
export function useCookieConsent() {
  const [consent, setConsentState] = useState<CookieConsent | null | undefined>(undefined)

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    setConsentState(stored === 'accepted' || stored === 'declined' ? stored : null)
  }, [])

  const setConsent = useCallback((value: CookieConsent) => {
    window.localStorage.setItem(STORAGE_KEY, value)
    setConsentState(value)
  }, [])

  return { consent, setConsent }
}
