import type { Holiday } from '@/core/domain'
import type { HolidayUpdateInput } from '@/core/repositories/interfaces'
import { getHolidayRepository } from '@/core/repositories/RepositoryFactory'

class HolidayServiceClass {
  async list(): Promise<Holiday[]> {
    return getHolidayRepository().findAll()
  }

  async update(id: string, input: HolidayUpdateInput): Promise<Holiday> {
    return getHolidayRepository().update(id, input)
  }
}

export const HolidayService = new HolidayServiceClass()
