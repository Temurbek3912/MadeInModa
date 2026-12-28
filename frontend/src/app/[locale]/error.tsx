'use client'
import { useEffect } from 'react'
import { useLocale } from '@/hooks/useLocale'

interface Props {
  error: Error & { digest?: string }
  reset: () => void
}

/**
 * Production readiness (2026-07-30): раньше нигде в проекте не было ни
 * одного error.tsx — любая ошибка рендера (даже мелкая, в одном
 * компоненте) приводила к полностью пустому белому экрану без единой
 * возможности восстановиться, без объяснения человеку, что произошло.
 * Next.js App Router подхватывает эту границу автоматически для всего
 * поддерева /[locale]/... — оборачивать вручную ничего не нужно.
 */
export default function LocaleError({ error, reset }: Props) {
  const locale = useLocale()

  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error('Unhandled render error:', error)
  }, [error])

  const t = {
    ru: { title: 'Что-то пошло не так', body: 'Попробуйте обновить страницу. Если проблема повторится — сообщите нам.', retry: 'Попробовать снова', home: 'На главную' },
    uz: { title: 'Nimadir xato ketdi', body: "Sahifani yangilab ko'ring. Muammo takrorlansa — bizga xabar bering.", retry: 'Qayta urinish', home: 'Bosh sahifaga' },
    en: { title: 'Something went wrong', body: 'Please try reloading the page. If the problem continues, let us know.', retry: 'Try again', home: 'Go home' },
  }[locale]

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <h1 className="font-serif text-2xl mb-3 text-[var(--black)]">{t.title}</h1>
        <p className="text-sm text-[var(--gray)] mb-8">{t.body}</p>
        <div className="flex items-center justify-center gap-4">
          <button onClick={reset} className="btn-black">{t.retry}</button>
          <a href={`/${locale}`} className="btn-outline">{t.home}</a>
        </div>
      </div>
    </div>
  )
}
