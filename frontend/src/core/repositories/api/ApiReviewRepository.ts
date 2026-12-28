import type { Review } from '@/core/domain'
import type { IReviewRepository, ReviewCreateInput } from '@/core/repositories/interfaces/IReviewRepository'
import { httpClient } from './httpClient'

export class ApiReviewRepository implements IReviewRepository {
  async findByProductId(productId: string): Promise<Review[]> {
    return httpClient<Review[]>(`/reviews/product/${productId}`)
  }

  async create(input: ReviewCreateInput): Promise<Review> {
    return httpClient<Review>('/reviews', { method: 'POST', body: JSON.stringify(input) })
  }

  async setPublished(id: string, isPublished: boolean): Promise<Review> {
    // backend: `is_published: bool` — обычный параметр функции без Pydantic-
    // модели тела, FastAPI трактует его как query-параметр, не JSON body.
    return httpClient<Review>(`/reviews/${id}/moderate?is_published=${isPublished}`, {
      method: 'PATCH',
    })
  }

  async delete(id: string): Promise<void> {
    await httpClient<void>(`/reviews/${id}`, { method: 'DELETE' })
  }
}
