import type { EntityId, Holiday } from '@/core/domain'

export interface HolidayUpdateInput {
  name: string
  startMonth: number
  startDay: number
  endMonth: number
  endDay: number
  isActive: boolean
  musicUrl?: string | null
}

/**
 * Набор праздников зафиксирован (решение владельца, 25.10.2026): их нельзя ни
 * добавить, ни удалить — только изменить название, даты, включённость и музыку.
 * Поэтому здесь нет create/delete, а `key` не редактируется: за ним закреплён
 * набор оформления (ёлка, олени и т.д.).
 */
export interface IHolidayRepository {
  findAll(): Promise<Holiday[]>
  update(id: EntityId, input: HolidayUpdateInput): Promise<Holiday>
}
