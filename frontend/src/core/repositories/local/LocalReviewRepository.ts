import type { Review } from '@/core/domain'
import type { IReviewRepository, ReviewCreateInput } from '../interfaces/IReviewRepository'
import { readCollection, writeCollection, generateId, nowIso } from './storage/localStorageClient'

const KEY = 'reviews'

export class LocalReviewRepository implements IReviewRepository {
  private getAll(): Review[] {
    return readCollection<Review>(KEY, [])
  }

  private saveAll(reviews: Review[]): void {
    writeCollection(KEY, reviews)
  }

  async findByProductId(productId: string): Promise<Review[]> {
    return this.getAll().filter(r => r.productId === productId)
  }

  async create(input: ReviewCreateInput): Promise<Review> {
    const now = nowIso()
    const review: Review = {
      id: generateId('rev'),
      ...input,
      isPublished: false, // требует модерации перед публикацией
      createdAt: now,
      updatedAt: now,
    }
    this.saveAll([review, ...this.getAll()])
    return review
  }

  async setPublished(id: string, isPublished: boolean): Promise<Review> {
    const reviews = this.getAll()
    const idx = reviews.findIndex(r => r.id === id)
    if (idx === -1) throw new Error(`Review ${id} not found`)
    reviews[idx] = { ...reviews[idx], isPublished, updatedAt: nowIso() }
    this.saveAll(reviews)
    return reviews[idx]
  }

  async delete(id: string): Promise<void> {
    this.saveAll(this.getAll().filter(r => r.id !== id))
  }
}
