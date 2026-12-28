import type { Holiday, Season } from '@/core/domain'
import type { ISiteThemeRepository, SiteTheme } from '../interfaces/ISiteThemeRepository'
import { readValue, writeValue, readCollection } from './storage/localStorageClient'
import { SEED_HOLIDAYS } from './storage/seedData'

const SEASON_KEY = 'site_theme_season_override'
const HOLIDAY_KEY = 'site_theme_holiday_override'
const HOLIDAYS_KEY = 'holidays'
const MUSIC_KEY_PREFIX = 'site_theme_music_url_'

// 2026-08-11: "праздничное оформление должно включаться примерно за 7
// дней до праздника" — зеркало DEFAULT_LEAD_DAYS в
// backend/app/services/holiday_service.py. Меняете здесь — проверьте и
// backend-версию (и наоборот).
const DEFAULT_LEAD_DAYS = 7

/** Зеркало `calculate_calendar_season()` на backend — см. докстринг там. */
function calculateCalendarSeason(now: Date): Exclude<Season, 'all'> {
  const month = now.getMonth() + 1 // JS Date: 0-индексация месяца
  if (month === 12 || month === 1 || month === 2) return 'winter'
  if (month >= 3 && month <= 5) return 'spring'
  if (month >= 6 && month <= 8) return 'summer'
  return 'autumn'
}

function seasonMode(override: Season | null): SiteTheme['seasonMode'] {
  if (override === null) return 'auto'
  if (override === 'all') return 'default'
  return 'manual'
}

/**
 * Зеркало `is_holiday_active()` на backend (holiday_service.py) — та же
 * логика: today попадает в [start - leadDays; end] по месяцу/дню без
 * привязки к году, с обработкой перехода через границу года (Новый год:
 * start=31.12, end=01.01). Перебираем соседние года как якорь для `end`,
 * чтобы арифметика "минус N дней" через реальные JS Date корректно съедала
 * переходы через месяцы/год — та же идея, что и в Python-версии.
 */
function isHolidayActive(h: Holiday, today: Date, leadDays: number = DEFAULT_LEAD_DAYS): boolean {
  for (const yearOffset of [-1, 0, 1]) {
    const endYear = today.getFullYear() + yearOffset
    const end = new Date(endYear, h.endMonth - 1, h.endDay, 23, 59, 59, 999)
    if (end.getMonth() !== h.endMonth - 1) continue // невалидная дата (напр. 30 февраля) — защита

    const startsAfterEnds = h.startMonth > h.endMonth || (h.startMonth === h.endMonth && h.startDay > h.endDay)
    const startYear = startsAfterEnds ? endYear - 1 : endYear
    const coreStart = new Date(startYear, h.startMonth - 1, h.startDay)
    if (coreStart.getMonth() !== h.startMonth - 1) continue

    const windowStart = new Date(coreStart)
    windowStart.setDate(windowStart.getDate() - leadDays)

    if (windowStart <= today && today <= end) return true
  }
  return false
}

/** Зеркало `resolve_active_holiday()` на backend. */
function resolveActiveHoliday(holidays: Holiday[], overrideId: string | null, today: Date): Holiday | null {
  if (overrideId !== null) {
    return holidays.find(h => h.id === overrideId && h.isActive) ?? null
  }
  return holidays.find(h => h.isActive && isHolidayActive(h, today)) ?? null
}

/**
 * Зеркало `_resolve_music_url()` на backend (schemas/mappers/site_theme_mapper.py) —
 * праздник со своим треком побеждает, иначе трек активного сезона, иначе null.
 */
function resolveMusicUrl(activeSeason: Season, activeHoliday: Holiday | null): string | null {
  if (activeHoliday?.musicUrl) return activeHoliday.musicUrl
  if (activeSeason === 'all') return null
  return readValue<string | null>(MUSIC_KEY_PREFIX + activeSeason, null)
}

export class LocalSiteThemeRepository implements ISiteThemeRepository {
  private toDTO(seasonOverrideValue: Season | null, holidayOverrideValue: string | null): SiteTheme {
    const holidays = readCollection<Holiday>(HOLIDAYS_KEY, SEED_HOLIDAYS)
    const activeHoliday = resolveActiveHoliday(holidays, holidayOverrideValue, new Date())
    const activeSeason = seasonOverrideValue ?? calculateCalendarSeason(new Date())
    return {
      id: 'local-singleton',
      seasonMode: seasonMode(seasonOverrideValue),
      activeSeason,
      seasonOverride: seasonOverrideValue,
      holidayMode: holidayOverrideValue !== null ? 'manual' : 'auto',
      activeHoliday,
      holidayOverride: holidayOverrideValue,
      musicUrl: resolveMusicUrl(activeSeason, activeHoliday),
      musicUrlSpring: readValue<string | null>(MUSIC_KEY_PREFIX + 'spring', null),
      musicUrlSummer: readValue<string | null>(MUSIC_KEY_PREFIX + 'summer', null),
      musicUrlAutumn: readValue<string | null>(MUSIC_KEY_PREFIX + 'autumn', null),
      musicUrlWinter: readValue<string | null>(MUSIC_KEY_PREFIX + 'winter', null),
    }
  }

  async get(): Promise<SiteTheme> {
    return this.toDTO(
      readValue<Season | null>(SEASON_KEY, null),
      readValue<string | null>(HOLIDAY_KEY, null)
    )
  }

  async setSeasonOverride(season: Season | null): Promise<SiteTheme> {
    writeValue(SEASON_KEY, season)
    return this.toDTO(season, readValue<string | null>(HOLIDAY_KEY, null))
  }

  async setHolidayOverride(holidayId: string | null): Promise<SiteTheme> {
    writeValue(HOLIDAY_KEY, holidayId)
    return this.toDTO(readValue<Season | null>(SEASON_KEY, null), holidayId)
  }

  async setSeasonMusicUrl(season: Season, url: string | null): Promise<SiteTheme> {
    writeValue(MUSIC_KEY_PREFIX + season, url)
    return this.toDTO(
      readValue<Season | null>(SEASON_KEY, null),
      readValue<string | null>(HOLIDAY_KEY, null)
    )
  }
}
