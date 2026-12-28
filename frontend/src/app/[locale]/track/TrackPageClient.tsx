'use client'
import { useState, type FormEvent } from 'react'
import { useLocale } from '@/hooks/useLocale'
import { useOrderTracking } from '@/hooks/useOrders'
import { useT, formatPrice } from '@/lib/i18n'
import type { OrderStatus } from '@/core/domain'

/**
 * Гостевое отслеживание заказа (2026-07, фаза 1 п.3). Backend уже полностью
 * готов (GET /orders/track) — этой страницы просто не существовало. См.
 * useOrderTracking (hooks/useOrders.ts) и IOrderRepository.track().
 */
export default function TrackPageClient() {
  const locale = useLocale()
  const t = useT(locale)
  const { order, isSearching, error, searched, track, reset } = useOrderTracking()

  const [orderNumber, setOrderNumber] = useState('')
  const [phone, setPhone] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!orderNumber.trim() || !phone.trim()) return
    track(orderNumber, phone, locale)
  }

  function handleReset() {
    setOrderNumber('')
    setPhone('')
    reset()
  }

  const statusLabels: Record<OrderStatus, string> = t.track.statusLabels

  return (
    <div className="min-h-screen bg-[var(--white)]">
      <div className="wrapper py-16 md:py-24">
        <div className="max-w-lg mx-auto">
          <div className="mb-10 text-center">
            <div className="flex items-center justify-center gap-3 mb-4">
              <span className="w-6 h-px bg-[var(--gold)]" />
              <span className="text-2xs font-medium tracking-widest uppercase text-[var(--gold-text)]">
                {locale === 'ru' ? 'Покупателям' : locale === 'uz' ? 'Xaridorlar uchun' : 'Shopping'}
              </span>
              <span className="w-6 h-px bg-[var(--gold)]" />
            </div>
            <h1 className="font-serif text-3xl md:text-4xl font-normal text-[var(--black)] mb-3">{t.track.title}</h1>
            <p className="text-sm text-[var(--gray)]">{t.track.subtitle}</p>
          </div>

          {!order && (
            <form onSubmit={handleSubmit} className="space-y-4 mb-8">
              <div>
                <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.track.orderNumber}</label>
                <input
                  value={orderNumber}
                  onChange={e => setOrderNumber(e.target.value)}
                  placeholder={t.track.orderNumberPlaceholder}
                  required
                  className="w-full border border-[var(--gray-border)] px-4 py-3 text-sm focus:outline-none focus:border-[var(--black)]"
                />
              </div>
              <div>
                <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.track.phone}</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder={t.track.phonePlaceholder}
                  required
                  className="w-full border border-[var(--gray-border)] px-4 py-3 text-sm focus:outline-none focus:border-[var(--black)]"
                />
              </div>
              <button type="submit" disabled={isSearching} className="btn-black w-full py-3.5 text-xs disabled:opacity-50">
                {isSearching ? t.track.searching : t.track.submit}
              </button>
            </form>
          )}

          {error && (
            <p className="text-xs text-[var(--rose-text)] text-center mb-8">{error}</p>
          )}

          {searched && !order && !error && (
            <div className="text-center mb-8">
              <p className="text-sm text-[var(--gray)] mb-4">{t.track.notFound}</p>
              <button onClick={handleReset} className="text-xs tracking-wider uppercase underline underline-offset-4 text-[var(--black)] hover:text-[var(--gold-text)] transition-colors">
                {t.track.searchAnother}
              </button>
            </div>
          )}

          {order && (
            <div className="border border-[var(--gray-border)] p-6">
              <div className="flex items-center justify-between mb-6 pb-6 border-b border-[var(--gray-border)]">
                <div>
                  <p className="font-serif text-2xl">{order.orderNumber}</p>
                  <p className="text-2xs text-[var(--gray)] mt-1">
                    {t.track.orderedOn} {new Date(order.createdAt).toLocaleDateString(locale === 'ru' ? 'ru-RU' : locale === 'uz' ? 'uz-UZ' : 'en-US')}
                  </p>
                </div>
                <span className="text-2xs font-medium tracking-wider uppercase px-3 py-1.5 border border-[var(--black)]">
                  {statusLabels[order.status]}
                </span>
              </div>

              <p className="text-2xs font-medium tracking-wider uppercase text-[var(--gray)] mb-3">{t.track.items}</p>
              <ul className="space-y-3 mb-6">
                {order.items.map(item => (
                  <li key={item.id} className="flex items-center justify-between text-sm">
                    <div>
                      <p className="text-[var(--black)]">{item.productNameSnapshot}</p>
                      <p className="text-2xs text-[var(--gray)]">{item.colorName} · {item.size} · ×{item.quantity}</p>
                    </div>
                    <span>{formatPrice(item.unitPrice * item.quantity, locale)}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-[var(--gray-border)] space-y-2">
                {order.discountAmount > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--gray)]">{t.track.discount}{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                    <span className="text-[var(--rose-text)]">−{formatPrice(order.discountAmount, locale)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs tracking-wider uppercase">{t.track.total}</span>
                  <span className="text-xl font-medium">{formatPrice(order.total, locale)}</span>
                </div>
              </div>

              <button onClick={handleReset} className="mt-6 text-xs tracking-wider uppercase underline underline-offset-4 text-[var(--gray)] hover:text-[var(--black)] transition-colors">
                {t.track.searchAnother}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
