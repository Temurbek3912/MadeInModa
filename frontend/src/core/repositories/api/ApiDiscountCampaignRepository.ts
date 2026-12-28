import type { Discount } from '@/core/domain'
import type {
  DiscountCreateInput,
  DiscountUpdateInput,
  IDiscountCampaignRepository,
} from '../interfaces/IDiscountCampaignRepository'
import { httpClient } from './httpClient'

export class ApiDiscountCampaignRepository implements IDiscountCampaignRepository {
  async findAll(): Promise<Discount[]> {
    return httpClient<Discount[]>('/discounts')
  }

  async create(input: DiscountCreateInput): Promise<Discount[]> {
    return httpClient<Discount[]>('/discounts', { method: 'POST', body: JSON.stringify(input) })
  }

  async update(id: string, input: DiscountUpdateInput): Promise<Discount> {
    return httpClient<Discount>(`/discounts/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
  }

  async delete(id: string): Promise<void> {
    await httpClient<void>(`/discounts/${id}`, { method: 'DELETE' })
  }
}
