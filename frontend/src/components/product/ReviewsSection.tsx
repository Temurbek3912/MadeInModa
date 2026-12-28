'use client'
import { useState, type FormEvent } from 'react'
import { useReviews, useCreateReview } from '@/hooks/useReviews'
import { useAnonymousId } from '@/hooks/shared/useAnonymousId'
import { useCustomerAuth } from '@/hooks/useCustomerAuth'
import { useT } from '@/lib/i18n'
import type { Locale } from '@/core/domain'

interface Props {
  productId: string
  locale: Locale
}

const STAR_PATH = '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2'

function StarRating({ value, size = 14 }: { value: number; size?: number }) {
  const rounded = Math.round(value)
  return (
    <div className="flex gap-0.5" aria-label={`${value.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map(i => (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill={i <= rounded ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.5"
          className={i <= rounded ? 'text-[var(--gold-text)]' : 'text-[var(--gray-border)]'}
        >
          <polygon points={STAR_PATH} />
        </svg>
      ))}
    </div>
  )
}

/**
 * Отзывы товара — список + средний рейтинг + форма отправки.
 * ReviewService/ReviewRepository/backend уже полностью готовы (см. аудит,
 * находка №3) — здесь только недостающий UI. customerId — анонимный
 * device-scoped UUID для гостя, реальный customerId — для вошедшего через
 * Google (2026-07) — тот же принцип, что и в useFavorites.ts (backend
 * customer_id — просто UUID-колонка, без разницы, откуда он взялся).
 */
export default function ReviewsSection({ productId, locale }: Props) {
  const t = useT(locale)
  const { data, isLoading, refetch } = useReviews(productId)
  const { createReview, isSubmitting, error } = useCreateReview()
  const { anonymousId } = useAnonymousId()
  const { customer } = useCustomerAuth()
  const effectiveId = customer?.id ?? anonymousId

  const [formOpen, setFormOpen] = useState(false)
  // Вошедший покупатель уже сообщил своё имя при входе через Google —
  // не заставляем вводить его ещё раз для отзыва.
  const [name, setName] = useState(customer?.fullName ?? '')
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [justSubmitted, setJustSubmitted] = useState(false)

  const reviews = data?.reviews ?? []
  const averageRating = data?.averageRating ?? 0

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !comment.trim()) return

    await createReview({
      productId,
      customerId: effectiveId,
      customerName: name.trim(),
      rating: rating as 1 | 2 | 3 | 4 | 5,
      comment: comment.trim(),
    })

    setName(customer?.fullName ?? '')
    setComment('')
    setRating(5)
    setFormOpen(false)
    setJustSubmitted(true)
    refetch()
  }

  return (
    <div className="mt-24 max-w-3xl">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <h2 className="font-serif text-2xl font-normal text-[var(--black)] mb-2">{t.product.reviews}</h2>
          {reviews.length > 0 && (
            <div className="flex items-center gap-2">
              <StarRating value={averageRating} />
              <span className="text-xs text-[var(--gray)]">
                {averageRating.toFixed(1)} · {reviews.length} {t.product.reviewsWord}
              </span>
            </div>
          )}
        </div>
        <button onClick={() => setFormOpen(o => !o)} className="btn-outline py-2 px-6 text-xs">
          {formOpen ? t.common.cancel : t.product.writeReview}
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSubmit} className="border border-[var(--gray-border)] p-6 mb-10 space-y-4">
          <div>
            <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.product.yourRating}</label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map(i => (
                <button type="button" key={i} onClick={() => setRating(i)} aria-label={String(i)}>
                  <svg
                    width="22" height="22" viewBox="0 0 24 24"
                    fill={i <= rating ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5"
                    className={i <= rating ? 'text-[var(--gold-text)]' : 'text-[var(--gray-border)]'}
                  >
                    <polygon points={STAR_PATH} />
                  </svg>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.product.yourName}</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              required
              maxLength={255}
              className="w-full border border-[var(--gray-border)] px-3 py-2.5 text-sm focus:outline-none focus:border-[var(--black)]"
            />
          </div>

          <div>
            <label className="block text-2xs font-medium tracking-wider uppercase mb-2">{t.product.yourReview}</label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              required
              rows={4}
              className="w-full border border-[var(--gray-border)] px-3 py-2.5 text-sm focus:outline-none focus:border-[var(--black)] resize-none"
            />
          </div>

          {error && <p className="text-xs text-[var(--rose-text)]">{error}</p>}

          <button type="submit" disabled={isSubmitting} className="btn-black py-3 px-8 text-xs disabled:opacity-50">
            {isSubmitting ? t.common.loading : t.product.submitReview}
          </button>
        </form>
      )}

      {justSubmitted && !formOpen && (
        <p className="text-xs text-[var(--gray)] mb-8">{t.product.reviewSubmitted}</p>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-16 skeleton" />)}
        </div>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-[var(--gray)]">{t.product.noReviews}</p>
      ) : (
        <div className="space-y-6 divide-y divide-[var(--gray-border)]">
          {reviews.map(r => (
            <div key={r.id} className="pt-6 first:pt-0 first:border-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[var(--black)]">{r.customerName}</span>
                <StarRating value={r.rating} size={12} />
              </div>
              <p className="text-xs text-[var(--gray)] leading-relaxed">{r.comment}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
