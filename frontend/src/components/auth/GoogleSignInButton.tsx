'use client'
import { useCallback, useRef, useState } from 'react'
import Script from 'next/script'
import { useCustomerAuth } from '@/hooks/useCustomerAuth'
import { isLocalMode } from '@/core/repositories/RepositoryFactory'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (resp: { credential: string }) => void }) => void
          renderButton: (element: HTMLElement, options: Record<string, unknown>) => void
        }
      }
    }
  }
}

interface Props {
  locale: 'ru' | 'uz' | 'en'
  onSignedIn?: () => void
}

/**
 * 2026-07: Google Identity Services — рендерит РЕАЛЬНУЮ кнопку Google (не
 * стилизуем сами, это официальная библиотека), которая отдаёт нам ID-токен
 * через callback. Токен идёт напрямую в CustomerAuthService.signInWithGoogle
 * → POST /auth/customer/google → backend проверяет подпись+aud (см.
 * app/core/google_auth.py) и выдаёт СВОИ, отдельные токены сессии.
 */
export default function GoogleSignInButton({ locale, onSignedIn }: Props) {
  const { signInWithGoogle } = useCustomerAuth()
  const buttonRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID

  const handleScriptLoad = useCallback(() => {
    if (!window.google || !buttonRef.current || !clientId) return
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async (resp) => {
        setError(null)
        try {
          await signInWithGoogle(resp.credential)
          onSignedIn?.()
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Не удалось войти')
        }
      },
    })
    window.google.accounts.id.renderButton(buttonRef.current, {
      theme: 'outline',
      size: 'large',
      width: 320,
      locale: locale === 'ru' ? 'ru' : locale === 'uz' ? 'uz' : 'en',
      text: 'continue_with',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, locale])

  if (isLocalMode()) {
    return (
      <p className="text-xs text-[var(--gray)] border border-[var(--gray-border)] p-4 text-center">
        {locale === 'ru' ? 'Вход через Google недоступен в демо-режиме.'
          : locale === 'uz' ? 'Google orqali kirish demo rejimida mavjud emas.'
          : 'Google sign-in is not available in demo mode.'}
      </p>
    )
  }

  if (!clientId) {
    return (
      <p className="text-xs text-[var(--gray)] border border-[var(--gray-border)] p-4 text-center">
        {locale === 'ru' ? 'Вход через Google пока не настроен.'
          : locale === 'uz' ? 'Google orqali kirish hali sozlanmagan.'
          : 'Google sign-in is not configured yet.'}
      </p>
    )
  }

  return (
    <div>
      {/* onReady, а не только onLoad: если next/script уже вставил этот
          скрипт для другого экземпляра этого компонента раньше на этой же
          странице, onLoad второй раз не сработает — onReady вызывается в
          обоих случаях (и при первой загрузке, и при повторном монтировании). */}
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={handleScriptLoad}
      />
      <div ref={buttonRef} />
      {error && <p className="text-xs text-[var(--rose-text)] mt-2">{error}</p>}
    </div>
  )
}
