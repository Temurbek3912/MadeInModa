'use client'
import { useAsync } from './shared/useAsync'
import { ActivityLogService } from '@/core/services'

export function useActivityLog(limit = 50) {
  return useAsync(() => ActivityLogService.recent(limit), [limit])
}
