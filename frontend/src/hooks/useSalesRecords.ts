'use client'
import { useCallback, useState } from 'react'
import { useAsync } from './shared/useAsync'
import { SalesRecordService } from '@/core/services'
import type { SalesRecordCreateInput } from '@/core/repositories/interfaces'

export function useSalesRecords() {
  return useAsync(() => SalesRecordService.list(), [])
}

export function useRecordSale() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const recordSale = useCallback(async (input: SalesRecordCreateInput) => {
    setIsSubmitting(true)
    setError(null)
    try {
      const record = await SalesRecordService.record(input)
      setIsSubmitting(false)
      return record
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось записать продажу'
      setError(message)
      setIsSubmitting(false)
      throw err
    }
  }, [])

  return { recordSale, isSubmitting, error }
}
