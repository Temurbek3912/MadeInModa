import type { Holiday } from '@/core/domain'
import type { HolidayUpdateInput, IHolidayRepository } from '../interfaces/IHolidayRepository'
import { httpClient } from './httpClient'

export class ApiHolidayRepository implements IHolidayRepository {
  async findAll(): Promise<Holiday[]> {
    return httpClient<Holiday[]>('/holidays')
  }

  async update(id: string, input: HolidayUpdateInput): Promise<Holiday> {
    return httpClient<Holiday>(`/holidays/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
  }
}
