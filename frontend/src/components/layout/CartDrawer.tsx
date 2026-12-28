'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import SafeImage from '@/components/ui/SafeImage'
import { useUIStore } from '@/lib/ui-store'
import { useLocale } from '@/hooks/useLocale'
import { useCart } from '@/hooks/useCart'
import { useT, formatPrice, getI18n } from '@/lib/i18n'
import { resolveProductTranslation, DEFAULT_LOCALE } from '@/core/domain'

export default function CartDrawer() {
  const locale = useLocale()
  const { cartOpen, toggleCart } = useUIStore()
  // 02.11.2026: позиции корзины грузятся с backend только после первого открытия (раньше — на каждой
  // странице, пока корзина закрыта: N запросов ради невидимого списка). После первого открытия
  // список обновляется в фоне, как и раньше.
  const [everOpened, setEverOpened] = useState(false)
  useEffect(() => { if (cartOpen) setEverOpened(true) }, [cartOpen])
  const { lines, isLoading, total, remove, updateQuantity } = useCart(cartOpen || everOpened)
  const t = useT(locale)

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/40 z-50 transition-opacity duration-300 ${cartOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={() => toggleCart(false)}
      />

      <aside className={`fixed top-0 right-0 h-full w-full max-w-sm bg-[var(--white)] z-50 flex flex-col
        transition-transform duration-300 ease-out ${cartOpen ? 'translate-x-0' : 'translate-x-full'}`}>

        <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--gray-border)]">
          <h2 className="text-xs font-medium tracking-widest uppercase">{t.cart.title} ({lines.length})</h2>
          <button onClick={() => toggleCart(false)} aria-label={t.common.close} className="text-[var(--black)] hover:opacity-60 transition-opacity">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 px-6">
          {isLoading ? (
            <div className="h-full flex items-center justify-center text-[var(--gray)] text-xs">{t.common.loading}</div>
          ) : lines.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-4 text-[var(--gray)]">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/>
                <path d="M16 10a4 4 0 0 1-8 0"/>
              </svg>
              <p className="text-xs tracking-wider uppercase">{t.cart.empty}</p>
              <button onClick={() => toggleCart(false)} className="btn-outline py-2 px-6 text-xs">
                {t.nav.catalog}
              </button>
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--gray-border)]">
              {lines.map(({ item, product, variant, lineTotal }) => {
                const name = resolveProductTranslation(product, locale, DEFAULT_LOCALE).name
                const imageUrl = variant.images[0]?.url ?? product.images[0]?.url
                return (
                  <li key={item.id} className="py-5 flex gap-4">
                    <div className="relative w-20 aspect-[3/4] bg-[var(--gray-light)] flex-shrink-0 overflow-hidden">
                      <SafeImage src={imageUrl} alt={name} fill sizes="80px" className="object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-2xs text-[var(--gold-text)] font-medium tracking-widest uppercase mb-1">{product.brand}</p>
                      <p className="text-xs font-medium leading-snug mb-1 line-clamp-2">{name}</p>
                      <p className="text-2xs text-[var(--gray)] tracking-wider mb-3">
                        {t.product.size}: {variant.size} · {variant.colorName}
                      </p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 border border-[var(--gray-border)]">
                          <button
                            onClick={() => item.quantity > 1 ? updateQuantity(item.id, item.quantity - 1) : remove(item.id)}
                            className="w-7 h-7 flex items-center justify-center text-sm hover:bg-[var(--gray-light)] transition-colors"
                          >−</button>
                          <span className="text-xs w-4 text-center">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="w-7 h-7 flex items-center justify-center text-sm hover:bg-[var(--gray-light)] transition-colors"
                          >+</button>
                        </div>
                        <span className="text-sm font-medium">{formatPrice(lineTotal, locale)}</span>
                      </div>
                    </div>
                    <button onClick={() => remove(item.id)} className="text-[var(--gray)] hover:text-[var(--black)] transition-colors self-start mt-1">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="px-6 py-6 border-t border-[var(--gray-border)] space-y-4">
            <div className="bg-[var(--gray-light)] px-4 py-3 space-y-1.5">
              <p className="text-2xs text-[var(--gray)] leading-relaxed">{t.cart.delivery_notice}</p>
              <p className="text-2xs text-[var(--rose-text)] font-medium">{t.cart.reserve_notice}</p>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs tracking-wider uppercase">{t.cart.subtotal}</span>
              <span className="text-base font-medium">{formatPrice(total, locale)}</span>
            </div>
            <Link
              href={`/${locale}/checkout`}
              onClick={() => toggleCart(false)}
              className="btn-black w-full text-center block"
            >
              {t.cart.checkout}
            </Link>
          </div>
        )}
      </aside>
    </>
  )
}
