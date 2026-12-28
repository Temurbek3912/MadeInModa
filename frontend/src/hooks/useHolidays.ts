'use client'
import { useState } from 'react'
import { useAsync } from './shared/useAsync'
import { HolidayService } from '@/core/services'
import type { HolidayUpdateInput } from '@/core/repositories/interfaces'

/** Праздники: только просмотр и изменение (добавлять и удалять нельзя — решение владельца). */
export function useHolidays() {
  const { data, isLoading, error, refetch } = useAsync(() => HolidayService.list(), [])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  async function update(id: string, input: HolidayUpdateInput): Promise<boolean> {
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await HolidayService.update(id, input)
      refetch()
      return true
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Не удалось изменить праздник')
      return false
    } finally {
      setIsSubmitting(false)
    }
  }

  return { holidays: data, isLoading, error, isSubmitting, submitError, update }
}
