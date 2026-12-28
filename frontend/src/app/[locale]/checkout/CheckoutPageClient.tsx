'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import SafeImage from '@/components/ui/SafeImage'
import { useLocale } from '@/hooks/useLocale'
import { useCart } from '@/hooks/useCart'
import { useCreateOrder } from '@/hooks/useOrders'
import { useCustomerAuth } from '@/hooks/useCustomerAuth'
import { DiscountService } from '@/core/services'
import { useT, formatPrice } from '@/lib/i18n'
import { trackPurchase } from '@/lib/analytics'
import { resolveProductTranslation, DEFAULT_LOCALE } from '@/core/domain'

export default function CheckoutPageClient() {
  const locale = useLocale()
  const { lines, total, clear } = useCart()
  const { createOrder, isSubmitting, error } = useCreateOrder()
  const t = useT(locale)

  const [form, setForm] = useState({
    name: '', email: '', phone: '', comment: '',
    deliveryCity: '', deliveryStreet: '', deliveryBuilding: '', deliveryApartment: '', deliveryLandmark: '',
  })
  const { customer } = useCustomerAuth()
  const [prefilledFromAccount, setPrefilledFromAccount] = useState(false)

  // 2026-07: вошедший через Google покупатель уже сообщил имя/email —
  // не заставляем вводить их заново. Только пустые поля (не перетираем,
  // если человек уже начал печатать до того, как сессия восстановилась),
  // и только один раз (иначе правки после подстановки будут затираться
  // при каждом ре-рендере).
  useEffect(() => {
    if (customer && !prefilledFromAccount) {
      setForm(prev => ({
        ...prev,
        name: prev.name || customer.fullName,
        email: prev.email || customer.email,
      }))
      setPrefilledFromAccount(true)
    }
  }, [customer, prefilledFromAccount])
  const [submitted, setSubmitted] = useState(false)

  const [couponCode, setCouponCode] = useState('')
  const [couponStatus, setCouponStatus] = useState<'idle' | 'checking' | 'applied' | 'invalid'>('idle')
  const [appliedDiscount, setAppliedDiscount] = useState(0)
  const [couponError, setCouponError] = useState<string | null>(null)

  const discountedTotal = Math.max(total - appliedDiscount, 0)

  async function handleApplyCoupon() {
    const code = couponCode.trim()
    if (!code) return
    setCouponStatus('checking')
    setCouponError(null)
    try {
      const result = await DiscountService.validateCoupon(code, total)
      if (result.ok) {
        setAppliedDiscount(result.discountAmount)
        setCouponStatus('applied')
      } else {
        setAppliedDiscount(0)
        setCouponStatus('invalid')
        setCouponError(result.reason ?? null)
      }
    } catch (err) {
      setAppliedDiscount(0)
      setCouponStatus('invalid')
      setCouponError(err instanceof Error ? err.message : null)
    }
  }

  function handleCouponCodeChange(value: string) {
    setCouponCode(value)
    // Код изменился после успешного применения — сбрасываем, пока не нажмут «Применить» заново,
    // чтобы случайно не отправить скидку, посчитанную для другого кода.
    if (couponStatus !== 'idle') {
      setCouponStatus('idle')
      setAppliedDiscount(0)
      setCouponError(null)
    }
  }

  function handleRemoveCoupon() {
    setCouponCode('')
    setCouponStatus('idle')
    setAppliedDiscount(0)
    setCouponError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (lines.length === 0) return

    const order = await createOrder({
      customerName: form.name,
      customerPhone: form.phone,
      customerEmail: form.email || undefined,
      comment: form.comment || undefined,
      deliveryCity: form.deliveryCity || undefined,
      deliveryStreet: form.deliveryStreet || undefined,
      deliveryBuilding: form.deliveryBuilding || undefined,
      deliveryApartment: form.deliveryApartment || undefined,
      deliveryLandmark: form.deliveryLandmark || undefined,
      couponCode: couponStatus === 'applied' ? couponCode.trim() : undefined,
      items: lines.map(({ product, variant, item }) => ({
        id: `${product.id}-${variant.id}`,
        productId: product.id,
        variantId: variant.id,
        productNameSnapshot: resolveProductTranslation(product, locale, DEFAULT_LOCALE).name,
        size: variant.size,
        colorName: variant.colorName,
        quantity: item.quantity,
        unitPrice: variant.price,
      })),
    })

    // Без этого GA/Метрика видят только "кто-то зашёл на сайт" — событие
    // покупки нужно, чтобы ответить на вопрос "какие каналы реально
    // приводят покупателей" (2026-07, фаза 2 бэклога, п.9).
    trackPurchase({ orderNumber: order.orderNumber, total: order.total })

    setSubmitted(true)
    clear()
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--white)]">
        <div className="text-center max-w-sm px-4">
          <div className="w-16 h-16 border border-[var(--black)] flex items-center justify-center mx-auto mb-6">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <h1 className="font-serif text-2xl font-normal mb-4">
            {locale === 'ru' ? 'Заказ принят!' : locale === 'uz' ? 'Buyurtma qabul qilindi!' : 'Order Received!'}
          </h1>
          <p className="text-xs text-[var(--gray)] leading-relaxed mb-8">
            {t.cart.delivery_notice}
          </p>
          <Link href={`/${locale}`} className="btn-black">{locale === 'ru' ? 'На главную' : locale === 'uz' ? 'Bosh sahifaga' : 'Back to Home'}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--white)]">
      <div className="wrapper py-12">
        <h1 className="font-serif text-3xl font-normal mb-10">{t.checkout.title}</h1>

        <div className="grid lg:grid-cols-2 gap-16">

          <form onSubmit={handleSubmit} className="space-y-8">

            <div className="border border-[var(--gold)] bg-[var(--gold-light)]/20 p-4">
              <p className="text-xs text-[var(--black)] leading-relaxed">{t.cart.delivery_notice}</p>
            </div>

            <div className="space-y-6">
              {([
                { key: 'name',  label: t.checkout.name,  type: 'text',  required: true },
                { key: 'email', label: t.checkout.email, type: 'email', required: true },
                // 2026-08-28, раздел 12 ТЗ: подсказка браузеру для мгновенной
                // обратной связи без похода на сервер — тот же принцип, что и
                // PhoneStr на backend (app/schemas/validators.py): минимум 7
                // цифр, любые пробелы/скобки/дефисы допустимы, НЕ привязано
                // к формату одной страны.
                { key: 'phone', label: t.checkout.phone, type: 'tel',   required: true, pattern: '(?:\\D*\\d){7,}\\D*' },
              ] as const).map(field => (
                <div key={field.key}>
                  <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{field.label}</label>
                  <input
                    type={field.type}
                    required={field.required}
                    pattern={'pattern' in field ? field.pattern : undefined}
                    title={field.key === 'phone'
                      ? (locale === 'ru' ? 'Номер телефона (минимум 7 цифр)' : locale === 'uz' ? 'Telefon raqami (kamida 7 ta raqam)' : 'Phone number (at least 7 digits)')
                      : undefined}
                    value={form[field.key]}
                    onChange={e => setForm(p => ({ ...p, [field.key]: e.target.value }))}
                    className="input-field"
                    data-testid={`checkout-${field.key}`}
                  />
                </div>
              ))}

              {/*
                2026-08-05: раньше структурированного адреса не было вообще —
                только свободный текст в комментарии, а реальный адрес
                менеджер уточнял по телефону уже после заказа (см.
                t.cart.delivery_notice выше). Город/улица/дом обязательны —
                то, без чего курьеру физически некуда ехать; квартира и
                ориентир — необязательны.
              */}
              <div className="pt-2">
                <p className="text-2xs font-medium tracking-wider uppercase mb-3 text-[var(--gray)]">{t.checkout.deliveryAddressTitle}</p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.checkout.deliveryCity}</label>
                    <input
                      type="text"
                      required
                      value={form.deliveryCity}
                      onChange={e => setForm(p => ({ ...p, deliveryCity: e.target.value }))}
                      className="input-field"
                      data-testid="delivery-city"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.checkout.deliveryStreet}</label>
                    <input
                      type="text"
                      required
                      value={form.deliveryStreet}
                      onChange={e => setForm(p => ({ ...p, deliveryStreet: e.target.value }))}
                      className="input-field"
                      data-testid="delivery-street"
                    />
                  </div>
                  <div>
                    <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.checkout.deliveryBuilding}</label>
                    <input
                      type="text"
                      required
                      value={form.deliveryBuilding}
                      onChange={e => setForm(p => ({ ...p, deliveryBuilding: e.target.value }))}
                      className="input-field"
                      data-testid="delivery-building"
                    />
                  </div>
                  <div>
                    <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.checkout.deliveryApartment}</label>
                    <input
                      type="text"
                      value={form.deliveryApartment}
                      onChange={e => setForm(p => ({ ...p, deliveryApartment: e.target.value }))}
                      className="input-field"
                      data-testid="delivery-apartment"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.checkout.deliveryLandmark}</label>
                    <input
                      type="text"
                      placeholder={t.checkout.deliveryLandmarkPlaceholder}
                      value={form.deliveryLandmark}
                      onChange={e => setForm(p => ({ ...p, deliveryLandmark: e.target.value }))}
                      className="input-field"
                      data-testid="delivery-landmark"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.checkout.comment}</label>
                <textarea
                  rows={3}
                  value={form.comment}
                  onChange={e => setForm(p => ({ ...p, comment: e.target.value }))}
                  className="input-field resize-none"
                />
              </div>
            </div>

            <p className="text-xs text-[var(--rose-text)]">{t.cart.reserve_notice}</p>

            {error && (
              <p className="text-2xs text-red-600 bg-red-50 px-3 py-2 border border-red-200">{error}</p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || lines.length === 0}
              className="btn-black w-full py-4 disabled:opacity-50"
            >
              {isSubmitting ? (locale === 'ru' ? 'Оформляем...' : '...') : t.checkout.submit}
            </button>
          </form>

          <div>
            <h2 className="text-xs font-medium tracking-widest uppercase mb-6 pb-4 border-b border-[var(--gray-border)]">
              {locale === 'ru' ? 'Ваш заказ' : locale === 'uz' ? 'Buyurtmangiz' : 'Your Order'}
            </h2>
            <ul className="divide-y divide-[var(--gray-border)]">
              {lines.map(({ item, product, variant, lineTotal }) => {
                const name = resolveProductTranslation(product, locale, DEFAULT_LOCALE).name
                const imageUrl = variant.images[0]?.url ?? product.images[0]?.url
                return (
                  <li key={item.id} className="py-4 flex gap-4">
                    <div className="relative w-16 aspect-[3/4] bg-[var(--gray-light)] overflow-hidden flex-shrink-0">
                      <SafeImage src={imageUrl} alt="" fill sizes="64px" className="object-cover" />
                    </div>
                    <div className="flex-1">
                      <p className="text-2xs text-[var(--gold-text)] font-medium tracking-widest uppercase mb-1">{product.brand}</p>
                      <p className="text-xs font-medium mb-1">{name}</p>
                      <p className="text-2xs text-[var(--gray)]">{t.product.size}: {variant.size} · {variant.colorName} · ×{item.quantity}</p>
                    </div>
                    <span className="text-sm font-medium">{formatPrice(lineTotal, locale)}</span>
                  </li>
                )
              })}
            </ul>

            <div className="pt-6 border-t border-[var(--gray-border)]">
              <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.checkout.couponCode}</label>
              {couponStatus === 'applied' ? (
                <div className="flex items-center justify-between border border-[var(--black)] px-3 py-2.5">
                  <span className="text-xs font-medium uppercase">{couponCode.trim()}</span>
                  <button type="button" onClick={handleRemoveCoupon} className="text-2xs text-[var(--gray)] underline underline-offset-2 hover:text-[var(--black)]">
                    {t.checkout.couponRemove}
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    value={couponCode}
                    onChange={e => handleCouponCodeChange(e.target.value)}
                    placeholder={t.checkout.couponPlaceholder}
                    className="input-field flex-1"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={!couponCode.trim() || couponStatus === 'checking'}
                    className="btn-outline px-6 text-xs disabled:opacity-50"
                  >
                    {couponStatus === 'checking' ? '...' : t.checkout.couponApply}
                  </button>
                </div>
              )}
              {couponStatus === 'invalid' && couponError && (
                <p className="mt-2 text-2xs text-[var(--rose-text)]">{couponError}</p>
              )}
            </div>

            <div className="pt-6 border-t border-[var(--gray-border)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs tracking-wider uppercase text-[var(--gray)]">{t.cart.subtotal}</span>
                <span className="text-sm">{formatPrice(total, locale)}</span>
              </div>
              {appliedDiscount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-xs tracking-wider uppercase text-[var(--gray)]">{t.checkout.discount}</span>
                  <span className="text-sm text-[var(--rose-text)]">−{formatPrice(appliedDiscount, locale)}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs tracking-wider uppercase">{t.checkout.total}</span>
                <span className="text-xl font-medium">{formatPrice(discountedTotal, locale)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
