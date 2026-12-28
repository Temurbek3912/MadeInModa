'use client'
import { useSyncExternalStore } from 'react'

/**
 * Совпадает с `@media (max-width: 767px)` в globals.css («Телефон», блок `.da-scene`).
 * Если менять порог там — менять и здесь.
 */
const PHONE = '(max-width: 767px)'

function subscribe(cb: () => void) {
  const mq = window.matchMedia(PHONE)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

/** `true` на ширине телефона. На сервере и при гидратации — `false` (декор и так рисуется только в браузере). */
export function usePhoneLayout(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false)
}
