import type { Category, Locale } from '@/core/domain'
import type { CategoryDTO } from '@/core/dto/OrderDTO'
import type {
  ICategoryRepository,
  CategoryCreateInput,
  CategoryUpdateInput,
} from '@/core/repositories/interfaces/ICategoryRepository'
import { httpClient } from './httpClient'

interface PageResponse<T> {
  items: T[]
  meta: { page: number; pageSize: number; totalItems: number; totalPages: number }
}

/** См. докстринг ApiProductRepository — тот же принцип (DTO для витрины, /full для домена). */
export class ApiCategoryRepository implements ICategoryRepository {
  async findAll(): Promise<Category[]> {
    const res = await httpClient<PageResponse<Category> | Category[]>('/categories/full')
    return Array.isArray(res) ? res : res.items
  }

  async listPublic(locale: Locale): Promise<CategoryDTO[]> {
    const rows = await httpClient<Array<Omit<CategoryDTO, 'description'> & { description?: string | null }>>(
      `/categories?locale=${locale}`
    )
    // Backend отдаёт отсутствующее описание как `null`, у DTO фронтенда поле необязательное (`undefined`).
    return rows.map(({ description, ...rest }) => ({ ...rest, ...(description ? { description } : {}) }))
  }

  async findById(id: string): Promise<Category | null> {
    try {
      return await httpClient<Category>(`/categories/${id}/full`)
    } catch (err) {
      if (isNotFound(err)) return null
      throw err
    }
  }

  async findBySlug(slug: string): Promise<Category | null> {
    try {
      return await httpClient<Category>(`/categories/by-slug/${encodeURIComponent(slug)}/full`)
    } catch (err) {
      if (isNotFound(err)) return null
      throw err
    }
  }

  async create(input: CategoryCreateInput): Promise<Category> {
    const created = await httpClient<{ id: string }>('/categories?locale=ru', {
      method: 'POST',
      body: JSON.stringify(input),
    })
    return await httpClient<Category>(`/categories/${created.id}/full`)
  }

  async update(id: string, input: CategoryUpdateInput): Promise<Category> {
    await httpClient<{ id: string }>(`/categories/${id}?locale=ru`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
    return await httpClient<Category>(`/categories/${id}/full`)
  }

  async delete(id: string): Promise<void> {
    await httpClient<void>(`/categories/${id}`, { method: 'DELETE' })
  }
}

function isNotFound(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'status' in err && (err as { status: number }).status === 404
}
