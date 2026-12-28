'use client'
import { useCallback, useState } from 'react'
import { useAsync } from './shared/useAsync'
import { StoreService } from '@/core/services'
import type { Locale } from '@/core/domain'
import type { StoreCreateInput, StoreUpdateInput } from '@/core/repositories/interfaces/IStoreRepository'

export function useStores(locale: Locale) {
  return useAsync(() => StoreService.list(locale), [locale])
}

/* 23.09.2026: зеркало useCategories.ts (useAdminCategories/useCreate.../
   useUpdate.../useDelete...) — тот же паттерн для магазинов, по прямому
   запросу владельца добавить управление магазинами из админки. */
export function useAdminStores() {
  return useAsync(() => StoreService.listAllForAdmin(), [])
}

interface MutationState {
  isSubmitting: boolean
  error: string | null
}

export function useCreateStore() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const createStore = useCallback(async (input: StoreCreateInput) => {
    setState({ isSubmitting: true, error: null })
    try {
      const store = await StoreService.create(input)
      setState({ isSubmitting: false, error: null })
      return store
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось создать магазин'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { createStore, ...state }
}

export function useUpdateStore() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const updateStore = useCallback(async (id: string, input: StoreUpdateInput) => {
    setState({ isSubmitting: true, error: null })
    try {
      const store = await StoreService.update(id, input)
      setState({ isSubmitting: false, error: null })
      return store
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось сохранить магазин'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { updateStore, ...state }
}

export function useDeleteStore() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const deleteStore = useCallback(async (id: string) => {
    setState({ isSubmitting: true, error: null })
    const result = await StoreService.remove(id)
    setState({ isSubmitting: false, error: result.ok ? null : (result.reason ?? null) })
    return result
  }, [])

  return { deleteStore, ...state }
}
