'use client'
import { useCallback, useState } from 'react'
import { useAsync } from './shared/useAsync'
import { ReviewService } from '@/core/services'
import { calculateAverageRating } from '@/core/domain'
import type { Review } from '@/core/domain'
import type { ReviewCreateInput } from '@/core/repositories/interfaces'

export interface ProductReviews {
  reviews: Review[]
  averageRating: number
}

/**
 * Отзывы конкретного товара. `ReviewService.listForProduct` уже отдаёт
 * только опубликованные (модерация — на backend, см. review_service.py:
 * list_for_product). averageRating считается локально той же доменной
 * функцией (`calculateAverageRating`), которой пользуется и
 * `ReviewService.averageRating()` — не второй сетевой запрос ради того
 * же числа, а переиспользование уже полученного списка.
 */
export function useReviews(productId: string | null) {
  return useAsync<ProductReviews>(async () => {
    if (!productId) return { reviews: [], averageRating: 0 }
    const reviews = await ReviewService.listForProduct(productId)
    return { reviews, averageRating: calculateAverageRating(reviews) }
  }, [productId])
}

interface MutationState {
  isSubmitting: boolean
  error: string | null
}

/** Отправка нового отзыва — публикация только после модерации на backend. */
export function useCreateReview() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const createReview = useCallback(async (input: ReviewCreateInput) => {
    setState({ isSubmitting: true, error: null })
    try {
      const review = await ReviewService.create(input)
      setState({ isSubmitting: false, error: null })
      return review
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось отправить отзыв'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { createReview, ...state }
}
