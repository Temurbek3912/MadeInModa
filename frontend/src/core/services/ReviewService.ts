import { calculateAverageRating } from '@/core/domain'
import { getReviewRepository, getFavoriteRepository } from '@/core/repositories/RepositoryFactory'
import type { ReviewCreateInput } from '@/core/repositories/interfaces'

class ReviewServiceClass {
  async listForProduct(productId: string) {
    const reviews = await getReviewRepository().findByProductId(productId)
    return reviews.filter(r => r.isPublished)
  }

  async averageRating(productId: string): Promise<number> {
    const reviews = await getReviewRepository().findByProductId(productId)
    return calculateAverageRating(reviews)
  }

  async create(input: ReviewCreateInput) {
    return getReviewRepository().create(input)
  }

  async moderate(id: string, isPublished: boolean) {
    return getReviewRepository().setPublished(id, isPublished)
  }
}

export const ReviewService = new ReviewServiceClass()

class FavoriteServiceClass {
  async listForCustomer(customerId: string): Promise<string[]> {
    return getFavoriteRepository().findByCustomerId(customerId)
  }

  async toggle(customerId: string, productId: string): Promise<boolean> {
    return getFavoriteRepository().toggle(customerId, productId)
  }
}

export const FavoriteService = new FavoriteServiceClass()
