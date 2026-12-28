'use client'
import { useEffect } from 'react'
import type { Locale } from '@/core/domain'

/**
 * Держит `<html lang>` в соответствии с языком страницы при переходе между языками без перезагрузки
 * (корневой layout один на весь сайт и при смене языка не перерисовывается). Первое значение при
 * загрузке страницы выставляет встроенный скрипт в `app/[locale]/layout.tsx` — раньше, чем сработает
 * этот эффект. Подробности, почему не в серверной разметке, — комментарий в `app/layout.tsx`.
 */
export default function HtmlLang({ locale }: { locale: Locale }) {
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return null
}
