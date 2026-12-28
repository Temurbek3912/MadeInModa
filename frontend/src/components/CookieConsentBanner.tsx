'use client'
import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import { useCookieConsent } from '@/hooks/useCookieConsent'

const COPY = {
  ru: {
    text: 'Мы используем cookie для работы корзины и (с вашего согласия) анонимной аналитики посещений.',
    link: 'Подробнее',
    accept: 'Принять',
    decline: 'Отклонить',
  },
  uz: {
    text: "Savat ishlashi va (roziligingiz bilan) anonim tashrif tahlili uchun cookie fayllardan foydalanamiz.",
    link: "Batafsil",
    accept: 'Qabul qilish',
    decline: 'Rad etish',
  },
  en: {
    text: 'We use cookies for the shopping cart and, with your consent, anonymous visit analytics.',
    link: 'Learn more',
    accept: 'Accept',
    decline: 'Decline',
  },
}

export default function CookieConsentBanner() {
  const locale = useLocale()
  const { consent, setConsent } = useCookieConsent()
  const t = COPY[locale]

  if (consent !== null) return null // ещё не смонтировались (undefined) ИЛИ решение уже принято раньше

  return (
    <div className="fixed bottom-0 inset-x-0 z-[90] bg-[var(--ink)] text-white">
      <div className="wrapper py-4 flex flex-col sm:flex-row items-center gap-3 sm:gap-6">
        <p className="text-xs text-white/70 flex-1 text-center sm:text-left">
          {t.text}{' '}
          <Link href={`/${locale}/info/privacy`} className="underline hover:text-white transition-colors">
            {t.link}
          </Link>
        </p>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={() => setConsent('declined')}
            className="text-xs font-medium px-4 py-2 border border-white/30 hover:border-white transition-colors"
          >
            {t.decline}
          </button>
          <button
            onClick={() => setConsent('accepted')}
            className="text-xs font-medium px-4 py-2 bg-white text-black hover:opacity-85 transition-opacity"
          >
            {t.accept}
          </button>
        </div>
      </div>
    </div>
  )
}
