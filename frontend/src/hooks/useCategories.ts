'use client'
import { useCallback, useState } from 'react'
import { useAsync } from './shared/useAsync'
import { CategoryService } from '@/core/services'
import type { Locale } from '@/core/domain'
import type { CategoryCreateInput, CategoryUpdateInput } from '@/core/repositories/interfaces'

export function useCategories(locale: Locale) {
  return useAsync(() => CategoryService.list(locale), [locale])
}

export function useAdminCategories() {
  return useAsync(() => CategoryService.listAllForAdmin(), [])
}

interface MutationState {
  isSubmitting: boolean
  error: string | null
}

export function useCreateCategory() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const createCategory = useCallback(async (input: CategoryCreateInput) => {
    setState({ isSubmitting: true, error: null })
    try {
      const category = await CategoryService.create(input)
      setState({ isSubmitting: false, error: null })
      return category
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось создать категорию'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { createCategory, ...state }
}

export function useUpdateCategory() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const updateCategory = useCallback(async (id: string, input: CategoryUpdateInput) => {
    setState({ isSubmitting: true, error: null })
    try {
      const category = await CategoryService.update(id, input)
      setState({ isSubmitting: false, error: null })
      return category
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось сохранить категорию'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { updateCategory, ...state }
}

export function useDeleteCategory() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const deleteCategory = useCallback(async (id: string) => {
    setState({ isSubmitting: true, error: null })
    const result = await CategoryService.remove(id)
    setState({ isSubmitting: false, error: result.ok ? null : (result.reason ?? null) })
    return result
  }, [])

  return { deleteCategory, ...state }
}
