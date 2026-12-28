'use client'
import { useState } from 'react'
import { useAsync } from './shared/useAsync'
import { SiteThemeService } from '@/core/services'
import type { Season } from '@/core/domain'

/**
 * `refetch` уже даёт useAsync — здесь дополнительно `setSeasonOverride`,
 * который сам вызывает refetch после успешной записи (админ должен сразу
 * увидеть новое состояние, не дожидаясь отдельного ручного обновления).
 */
export function useSiteTheme() {
  const { data, isLoading, error, refetch } = useAsync(() => SiteThemeService.get(), [])
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  async function setSeasonOverride(season: Season | null): Promise<void> {
    setIsSaving(true)
    setSaveError(null)
    try {
      await SiteThemeService.setSeasonOverride(season)
      refetch()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Не удалось сохранить оформление сайта')
    } finally {
      setIsSaving(false)
    }
  }

  async function setHolidayOverride(holidayId: string | null): Promise<void> {
    setIsSaving(true)
    setSaveError(null)
    try {
      await SiteThemeService.setHolidayOverride(holidayId)
      refetch()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Не удалось сохранить праздничное оформление')
    } finally {
      setIsSaving(false)
    }
  }

  async function setSeasonMusicUrl(season: Season, url: string | null): Promise<void> {
    setIsSaving(true)
    setSaveError(null)
    try {
      await SiteThemeService.setSeasonMusicUrl(season, url)
      refetch()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Не удалось сохранить трек')
    } finally {
      setIsSaving(false)
    }
  }

  return {
    theme: data,
    isLoading,
    error,
    isSaving,
    saveError,
    refetch,
    setSeasonOverride,
    setHolidayOverride,
    setSeasonMusicUrl,
  }
}
