import type { Discount } from '@/core/domain'
import type { DiscountCreateInput, DiscountUpdateInput } from '@/core/repositories/interfaces'
import { getDiscountCampaignRepository } from '@/core/repositories/RepositoryFactory'

class DiscountCampaignServiceClass {
  async list(): Promise<Discount[]> {
    return getDiscountCampaignRepository().findAll()
  }

  /** Один или несколько product_ids сразу — см. докстринг DiscountCreateInput. */
  async create(input: DiscountCreateInput): Promise<Discount[]> {
    return getDiscountCampaignRepository().create(input)
  }

  async update(id: string, input: DiscountUpdateInput): Promise<Discount> {
    return getDiscountCampaignRepository().update(id, input)
  }

  async remove(id: string): Promise<void> {
    return getDiscountCampaignRepository().delete(id)
  }
}

export const DiscountCampaignService = new DiscountCampaignServiceClass()
