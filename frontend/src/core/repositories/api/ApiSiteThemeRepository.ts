import type { Season } from '@/core/domain'
import type { ISiteThemeRepository, SiteTheme } from '../interfaces/ISiteThemeRepository'
import { httpClient } from './httpClient'

export class ApiSiteThemeRepository implements ISiteThemeRepository {
  async get(): Promise<SiteTheme> {
    return httpClient<SiteTheme>('/site-theme')
  }

  async setSeasonOverride(season: Season | null): Promise<SiteTheme> {
    return httpClient<SiteTheme>('/site-theme', {
      method: 'PATCH',
      body: JSON.stringify({ seasonOverride: season }),
    })
  }

  async setHolidayOverride(holidayId: string | null): Promise<SiteTheme> {
    return httpClient<SiteTheme>('/site-theme/holiday', {
      method: 'PATCH',
      body: JSON.stringify({ holidayOverride: holidayId }),
    })
  }

  async setSeasonMusicUrl(season: Season, url: string | null): Promise<SiteTheme> {
    return httpClient<SiteTheme>('/site-theme/music', {
      method: 'PATCH',
      body: JSON.stringify({ season, url }),
    })
  }
}
