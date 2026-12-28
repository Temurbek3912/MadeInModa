import type { BaseEntity, EntityId } from './shared/primitives'

export interface Review extends BaseEntity {
  productId: EntityId
  customerId: EntityId
  customerName: string   // снимок имени на момент отзыва
  rating: 1 | 2 | 3 | 4 | 5
  comment: string
  isPublished: boolean   // модерация перед публикацией
}

export function calculateAverageRating(reviews: Review[]): number {
  const published = reviews.filter(r => r.isPublished)
  if (published.length === 0) return 0
  return published.reduce((sum, r) => sum + r.rating, 0) / published.length
}
