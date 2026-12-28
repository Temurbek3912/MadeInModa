import type { Holiday } from '@/core/domain'
import type { HolidayUpdateInput, IHolidayRepository } from '../interfaces/IHolidayRepository'
import { nowIso, readCollection, writeCollection } from './storage/localStorageClient'
import { SEED_HOLIDAYS } from './storage/seedData'

const KEY = 'holidays'

export class LocalHolidayRepository implements IHolidayRepository {
  async findAll(): Promise<Holiday[]> {
    return readCollection<Holiday>(KEY, SEED_HOLIDAYS)
  }

  async update(id: string, input: HolidayUpdateInput): Promise<Holiday> {
    const holidays = readCollection<Holiday>(KEY, SEED_HOLIDAYS)
    const idx = holidays.findIndex(h => h.id === id)
    if (idx === -1) throw new Error(`Праздник ${id} не найден`)
    const updated: Holiday = { ...holidays[idx], ...input, updatedAt: nowIso() }
    holidays[idx] = updated
    writeCollection(KEY, holidays)
    return updated
  }
}
