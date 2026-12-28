'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import { useCustomerAuth } from '@/hooks/useCustomerAuth'
import { useMyOrders } from '@/hooks/useOrders'
import { useT, formatPrice } from '@/lib/i18n'
import GoogleSignInButton from '@/components/auth/GoogleSignInButton'
import SafeImage from '@/components/ui/SafeImage'
import Logo from '@/components/ui/Logo'
import { CustomerAuthService } from '@/core/services'
import type { OrderStatus } from '@/core/domain'

/**
 * 2026-07: полная замена декоративного email/password-макета (0 рабочих
 * кнопок — см. аудит) на реальный вход через Google + настоящую историю
 * заказов (GET /orders/my). Заказы, оформленные ДО первого входа (как
 * гость) — не появятся здесь автоматически (нет надёжного способа связать
 * их постфактум без ложных совпадений), для них по-прежнему есть /track —
 * честно об этом написано, а не притворяемся, что history полная.
 */
export default function AccountPageClient() {
  const locale = useLocale()
  const t = useT(locale)
  const { customer, isLoading, logout } = useCustomerAuth()
  const { data: orders, isLoading: ordersLoading } = useMyOrders(customer?.id ?? null)
  const [isConnectingTelegram, setIsConnectingTelegram] = useState(false)
  const [telegramError, setTelegramError] = useState<string | null>(null)

  async function handleConnectTelegram() {
    setIsConnectingTelegram(true)
    setTelegramError(null)
    try {
      const deepLink = await CustomerAuthService.getTelegramLink()
      window.open(deepLink, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setTelegramError(err instanceof Error ? err.message : 'Не удалось получить ссылку для подключения')
    } finally {
      setIsConnectingTelegram(false)
    }
  }

  const copy = {
    ru: {
      subtitle: 'Войдите через Google — это займёт пару секунд',
      greeting: 'Здравствуйте', logout: 'Выйти', myOrders: 'Мои заказы',
      noOrders: 'Заказов пока нет.',
      olderOrdersHint: 'Заказы, оформленные до входа в аккаунт, здесь не появятся автоматически.',
      trackLink: 'Отследить заказ по номеру', wishlistLink: 'Моё избранное',
      telegramTitle: 'Telegram-уведомления',
      telegramConnected: 'Подключено — вы получите уведомление, когда заказ передадут в доставку.',
      telegramDisconnected: 'Подключите Telegram, чтобы получать уведомление о статусе заказа.',
      telegramConnect: 'Подключить', telegramBadge: 'Подключено',
    },
    uz: {
      subtitle: "Google orqali kiring — bu bir necha soniya oladi",
      greeting: 'Salom', logout: 'Chiqish', myOrders: 'Buyurtmalarim',
      noOrders: 'Hozircha buyurtmalar yo\'q.',
      olderOrdersHint: "Hisobga kirishdan oldin rasmiylashtirilgan buyurtmalar bu yerda avtomatik ko'rinmaydi.",
      trackLink: 'Buyurtmani raqami orqali kuzatish', wishlistLink: 'Sevimlilarim',
      telegramTitle: 'Telegram bildirishnomalari',
      telegramConnected: 'Ulangan — buyurtma yetkazishga topshirilganda xabar olasiz.',
      telegramDisconnected: 'Buyurtma holati haqida xabar olish uchun Telegramni ulang.',
      telegramConnect: 'Ulash', telegramBadge: 'Ulangan',
    },
    en: {
      subtitle: 'Sign in with Google — it only takes a few seconds',
      greeting: 'Hello', logout: 'Sign Out', myOrders: 'My Orders',
      noOrders: 'No orders yet.',
      olderOrdersHint: "Orders placed before signing in won't appear here automatically.",
      trackLink: 'Track an order by number', wishlistLink: 'My Wishlist',
      telegramTitle: 'Telegram notifications',
      telegramConnected: "Connected — you'll be notified once your order ships.",
      telegramDisconnected: 'Connect Telegram to get notified about your order status.',
      telegramConnect: 'Connect', telegramBadge: 'Connected',
    },
  }[locale]

  const statusLabels: Record<OrderStatus, string> = t.track.statusLabels

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[var(--gray-border)] border-t-[var(--black)] rounded-full animate-spin" />
      </div>
    )
  }

  if (!customer) {
    return (
      <div className="min-h-screen bg-[var(--white)] flex items-center justify-center py-16">
        <div className="w-full max-w-sm px-4 text-center">
          <Logo variant="wordmark" background="auto" className="w-[176px] mx-auto mb-3" />
          <p className="text-2xs text-[var(--gray)] tracking-wider uppercase mb-10">{copy.subtitle}</p>
          <div className="flex justify-center">
            <GoogleSignInButton locale={locale} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--white)] py-16">
      <div className="wrapper max-w-2xl">
        <div className="flex items-center gap-4 mb-10 pb-8 border-b border-[var(--gray-border)]">
          {customer.avatarUrl ? (
            // 14.10.2026: тот же фикс, что и в Header.tsx — было голым
            // `next/image`, в обход SafeImage/ImageErrorBoundary. См. комментарий
            // там и CLAUDE.md.
            <div className="relative w-16 h-16 rounded-full overflow-hidden">
              {/* Без hideOnFail — см. комментарий в Header.tsx: иначе при сбое
                  загрузки аватара тут остаётся невидимый пустой кружок. */}
              <SafeImage src={customer.avatarUrl} alt={customer.fullName} fill sizes="64px" className="object-cover" />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-full bg-[var(--gray-light)] flex items-center justify-center font-serif text-xl">
              {customer.fullName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="flex-1">
            <p className="text-2xs text-[var(--gray)] tracking-wider uppercase mb-1">{copy.greeting}</p>
            <p className="font-serif text-xl">{customer.fullName}</p>
            <p className="text-xs text-[var(--gray)]">{customer.email}</p>
          </div>
          <button onClick={() => logout()} className="text-xs tracking-wider uppercase underline underline-offset-4 text-[var(--gray)] hover:text-[var(--black)] transition-colors">
            {copy.logout}
          </button>
        </div>

        <Link href={`/${locale}/wishlist`} className="block border border-[var(--gray-border)] p-6 mb-8 hover:border-[var(--black)] transition-colors">
          <p className="font-serif text-lg mb-1">{t.account.wishlist}</p>
          <p className="text-xs text-[var(--gray)]">{copy.wishlistLink} →</p>
        </Link>

        {/* 2026-08-11, Telegram-интеграция: см. CustomerAuthService.getTelegramLink.
            customer.telegramConnected приходит из CustomerDTO (backend) — undefined
            у покупателей, вошедших до этой фичи, трактуется так же, как false. */}
        <div className="border border-[var(--gray-border)] p-6 mb-8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-serif text-lg mb-1">{copy.telegramTitle}</p>
              <p className="text-xs text-[var(--gray)]">
                {customer.telegramConnected ? copy.telegramConnected : copy.telegramDisconnected}
              </p>
            </div>
            {customer.telegramConnected ? (
              <span className="text-2xs tracking-wider uppercase text-[var(--gray)] flex-shrink-0">{copy.telegramBadge}</span>
            ) : (
              <button
                onClick={handleConnectTelegram}
                disabled={isConnectingTelegram}
                className="text-xs tracking-wider uppercase underline underline-offset-4 text-[var(--gray)] hover:text-[var(--black)] transition-colors disabled:opacity-50 flex-shrink-0"
              >
                {copy.telegramConnect}
              </button>
            )}
          </div>
          {telegramError && <p className="text-xs text-red-600 mt-2">{telegramError}</p>}
        </div>

        <div className="flex items-center justify-between mb-4">
          <h2 className="font-serif text-xl">{copy.myOrders}</h2>
          <Link href={`/${locale}/track`} className="text-2xs tracking-wider uppercase underline underline-offset-4 text-[var(--gray)] hover:text-[var(--black)] transition-colors">
            {copy.trackLink}
          </Link>
        </div>

        {ordersLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-16 skeleton" />)}
          </div>
        ) : orders && orders.length > 0 ? (
          <div className="space-y-3 mb-4">
            {orders.map(order => (
              <div key={order.id} className="border border-[var(--gray-border)] p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{order.orderNumber}</p>
                  <p className="text-2xs text-[var(--gray)] mt-0.5">
                    {new Date(order.createdAt).toLocaleDateString(locale === 'ru' ? 'ru-RU' : locale === 'uz' ? 'uz-UZ' : 'en-US')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">{formatPrice(order.total, locale)}</p>
                  <p className="text-2xs text-[var(--gray)] mt-0.5">{statusLabels[order.status]}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--gray)] mb-2">{copy.noOrders}</p>
        )}

        <p className="text-xs text-[var(--gray)] leading-relaxed">{copy.olderOrdersHint}</p>
      </div>
    </div>
  )
}
