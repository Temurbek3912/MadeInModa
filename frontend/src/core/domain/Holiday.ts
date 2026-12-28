import type { BaseEntity } from './shared/primitives'

/**
 * Праздник — дата хранится как месяц+день БЕЗ года (повторяется каждый
 * год), не как конкретная дата с годом. `endMonth/endDay` может быть
 * МЕНЬШЕ `startMonth/startDay` — период оборачивается через границу года
 * (Новый год: start=31.12, end=01.01), это не ошибка данных.
 *
 * Зеркало `Holiday` на backend (app/domain/entities/holiday.py).
 */
export interface Holiday extends BaseEntity {
  key: string
  name: string
  startMonth: number
  startDay: number
  endMonth: number
  endDay: number
  isActive: boolean
  /** 2026-08-11, Phase D: null — владелец ещё не добавил трек для этого праздника. */
  musicUrl: string | null
}
