import type { Season } from '@/core/domain'
import type { SiteTheme } from '@/core/repositories/interfaces'
import { getSiteThemeRepository } from '@/core/repositories/RepositoryFactory'

class SiteThemeServiceClass {
  /**
   * 05.11.2026: оформление сайта читают сразу три места (провайдер декора, плеер музыки, сезонная подборка на
   * главной) — каждое при монтировании просило его у сервера отдельно (3 одинаковых запроса на главной).
   * Пока запрос в пути, остальные ждут тот же ответ. Это НЕ кэш: как только ответ пришёл, следующий вызов
   * (например, периодическое обновление или «обновить» в админке) идёт на сервер заново.
   */
  private pending: Promise<SiteTheme> | null = null

  async get(): Promise<SiteTheme> {
    if (this.pending) return this.pending
    const shared: Promise<SiteTheme> = getSiteThemeRepository().get().finally(() => {
      // Сбрасываем только СВОЮ запись: после записи (`pending = null`) мог начаться уже новый запрос.
      if (this.pending === shared) this.pending = null
    })
    this.pending = shared
    return shared
  }

  /** `null` — режим "авто". `'all'` — режим "дефолтное оформление". Конкретный сезон — форсировать его. */
  async setSeasonOverride(season: Season | null): Promise<SiteTheme> {
    this.pending = null
    return getSiteThemeRepository().setSeasonOverride(season)
  }

  /** `null` — сброс режима праздника в "авто" (определение по датам). */
  async setHolidayOverride(holidayId: string | null): Promise<SiteTheme> {
    this.pending = null
    return getSiteThemeRepository().setHolidayOverride(holidayId)
  }

  /** Один сезон за раз — владелец добавляет треки по мере появления файлов. `url: null` убирает трек. */
  async setSeasonMusicUrl(season: Season, url: string | null): Promise<SiteTheme> {
    this.pending = null
    return getSiteThemeRepository().setSeasonMusicUrl(season, url)
  }
}

export const SiteThemeService = new SiteThemeServiceClass()
export type { SiteTheme }
