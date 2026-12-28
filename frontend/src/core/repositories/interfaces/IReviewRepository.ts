import type { Review, EntityId } from '@/core/domain'

export interface ReviewCreateInput {
  productId: EntityId
  customerId: EntityId
  customerName: string
  rating: Review['rating']
  comment: string
}

export interface IReviewRepository {
  findByProductId(productId: EntityId): Promise<Review[]>
  create(input: ReviewCreateInput): Promise<Review>
  setPublished(id: EntityId, isPublished: boolean): Promise<Review>
  delete(id: EntityId): Promise<void>
}
