'use client'
import { useState, useEffect, useCallback, useRef } from 'react'

export interface AsyncState<T> {
  data: T | null
  isLoading: boolean
  error: string | null
}

/**
 * Общий паттерн для всех хуков, которые читают данные через сервисы.
 * Избегает дублирования useState×3 + useEffect в каждом use*.ts файле.
 *
 * deps — как в useEffect: хук перезапускает fetcher при изменении.
 */
export function useAsync<T>(fetcher: () => Promise<T>, deps: React.DependencyList): AsyncState<T> & { refetch: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ data: null, isLoading: true, error: null })
  const mountedRef = useRef(true)

  const load = useCallback(() => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))
    fetcher()
      .then(data => {
        if (mountedRef.current) setState({ data, isLoading: false, error: null })
      })
      .catch((err: unknown) => {
        if (mountedRef.current) {
          const message = err instanceof Error ? err.message : 'Произошла ошибка загрузки данных'
          setState({ data: null, isLoading: false, error: message })
        }
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    mountedRef.current = true
    load()
    return () => { mountedRef.current = false }
  }, [load])

  return { ...state, refetch: load }
}
