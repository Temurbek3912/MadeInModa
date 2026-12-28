'use client'
import { useState } from 'react'
import { useCookieConsent } from '@/hooks/useCookieConsent'

/**
 * 2026-07, фаза 3 бэклога, п.11: кнопка «Написать в WhatsApp/Telegram» вместо
 * классического онлайн-чата — для узбекского рынка часто работает лучше
 * (человек пишет туда, где уже сидит, а не в отдельном виджете чата на сайте).
 * Бесплатно — просто ссылка на wa.me/t.me, никакой инфраструктуры.
 *
 * Номер/юзернейм читаются из переменных окружения (см. .env.local.example) —
 * НЕ захардкожены: реального контакта для этого нет в коде (тот же принцип,
 * что и у Telegram-бота/аналитики — не выдумывать бизнес-данные). Если ни
 * один не задан, кнопка не рендерится вообще.
 */
export default function ContactButton() {
  const [open, setOpen] = useState(false)
  const whatsappPhone = process.env.NEXT_PUBLIC_WHATSAPP_PHONE
  const telegramUsername = process.env.NEXT_PUBLIC_TELEGRAM_CONTACT_USERNAME
  /* 23.09.2026: CookieConsentBanner — тоже fixed внизу экрана, но во всю
     ширину и с z-[90] (выше этой кнопки, z-40) — пока согласие не дано,
     баннер физически перекрывал эту кнопку (обе на bottom-5, баннер выше
     по слоям). Пока consent === null — сдвигаем кнопку выше баннера. */
  const { consent } = useCookieConsent()
  const bottomClass = consent === null ? 'bottom-24 sm:bottom-20' : 'bottom-5'

  if (!whatsappPhone && !telegramUsername) return null

  const onlyOneOption = Boolean(whatsappPhone) !== Boolean(telegramUsername)

  // Если настроен только один канал — сразу прямая ссылка, без лишнего клика на разворачивание меню.
  if (onlyOneOption) {
    const href = whatsappPhone
      ? `https://wa.me/${whatsappPhone}`
      : `https://t.me/${telegramUsername}`
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={whatsappPhone ? 'Написать в WhatsApp' : 'Написать в Telegram'}
        className={`fixed ${bottomClass} right-5 z-40 w-14 h-14 rounded-full bg-[var(--ink)] text-white flex items-center justify-center shadow-lg hover:scale-105 transition-all`}
      >
        {whatsappPhone ? <WhatsAppIcon /> : <TelegramIcon />}
      </a>
    )
  }

  return (
    <div className={`fixed ${bottomClass} right-5 z-40 flex flex-col items-end gap-3 transition-all`}>
      {open && (
        <div className="flex flex-col gap-2 bg-white border border-[var(--gray-border)] rounded-xl shadow-lg p-2 min-w-[200px]">
          <a
            href={`https://wa.me/${whatsappPhone}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-[var(--gray-light)] transition-colors"
          >
            <span className="w-9 h-9 rounded-full bg-[#25D366] text-white flex items-center justify-center flex-shrink-0"><WhatsAppIcon size={18} /></span>
            <span className="text-sm font-medium text-black">WhatsApp</span>
          </a>
          <a
            href={`https://t.me/${telegramUsername}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-[var(--gray-light)] transition-colors"
          >
            <span className="w-9 h-9 rounded-full bg-[#26A5E4] text-white flex items-center justify-center flex-shrink-0"><TelegramIcon size={18} /></span>
            <span className="text-sm font-medium text-black">Telegram</span>
          </a>
        </div>
      )}
      <button
        onClick={() => setOpen(o => !o)}
        aria-label="Написать нам"
        className="w-14 h-14 rounded-full bg-[var(--ink)] text-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
      >
        {open ? <CloseIcon /> : <ChatIcon />}
      </button>
    </div>
  )
}

function WhatsAppIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.16c-.24.68-1.4 1.3-1.93 1.34-.5.05-1 .07-1.6-.1-.37-.1-.85-.27-1.46-.53-2.58-1.11-4.26-3.72-4.4-3.89-.13-.17-1.05-1.4-1.05-2.67s.66-1.89.9-2.15c.24-.26.52-.32.7-.32.17 0 .35 0 .5.01.16.01.38-.06.6.45.24.58.79 2 .86 2.15.07.16.12.34.02.54-.1.2-.15.32-.3.5-.15.17-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.35 1.44.3.15.48.13.65-.07.17-.2.73-.85.93-1.14.2-.3.4-.24.65-.15.26.1 1.65.78 1.94.92.28.15.47.22.53.34.07.13.07.7-.17 1.38z"/>
    </svg>
  )
}

function TelegramIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="m22 2-7 20-4-9-9-4Z" fillRule="evenodd" clipRule="evenodd"/>
    </svg>
  )
}

function ChatIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  )
}
