'use client'
import { useCallback, useState } from 'react'
import { useAsync } from './shared/useAsync'
import { EmployeeService } from '@/core/services'
import type { EmployeeCreateInput, EmployeeUpdateInput } from '@/core/repositories/interfaces'

export function useEmployees() {
  return useAsync(() => EmployeeService.list(), [])
}

interface MutationState {
  isSubmitting: boolean
  error: string | null
}

export function useCreateEmployee() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const createEmployee = useCallback(async (input: EmployeeCreateInput) => {
    setState({ isSubmitting: true, error: null })
    const result = await EmployeeService.create(input)
    setState({ isSubmitting: false, error: result.ok ? null : (result.reason ?? null) })
    return result
  }, [])

  return { createEmployee, ...state }
}

export function useUpdateEmployee() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const updateEmployee = useCallback(async (id: string, input: EmployeeUpdateInput) => {
    setState({ isSubmitting: true, error: null })
    const result = await EmployeeService.update(id, input)
    setState({ isSubmitting: false, error: result.ok ? null : (result.reason ?? null) })
    return result
  }, [])

  return { updateEmployee, ...state }
}

export function useChangeEmployeePassword() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const changePassword = useCallback(async (id: string, newPassword: string) => {
    setState({ isSubmitting: true, error: null })
    try {
      await EmployeeService.changePassword(id, newPassword)
      setState({ isSubmitting: false, error: null })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось изменить пароль'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { changePassword, ...state }
}

/**
 * 2026-08-01: зеркалит EmployeeService.revokeSessions — backend это умел
 * (POST /auth/revoke-sessions/{id}), ни один компонент не вызывал.
 */
export function useRevokeEmployeeSessions() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const revokeSessions = useCallback(async (id: string) => {
    setState({ isSubmitting: true, error: null })
    try {
      await EmployeeService.revokeSessions(id)
      setState({ isSubmitting: false, error: null })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось завершить сессии'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { revokeSessions, ...state }
}

export function useDeleteEmployee() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const deleteEmployee = useCallback(async (id: string) => {
    setState({ isSubmitting: true, error: null })
    try {
      await EmployeeService.remove(id)
      setState({ isSubmitting: false, error: null })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось удалить сотрудника'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { deleteEmployee, ...state }
}

export function useToggleEmployeeActive() {
  const [state, setState] = useState<MutationState>({ isSubmitting: false, error: null })

  const toggleActive = useCallback(async (id: string) => {
    setState({ isSubmitting: true, error: null })
    try {
      const employee = await EmployeeService.toggleActive(id)
      setState({ isSubmitting: false, error: null })
      return employee
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось изменить статус'
      setState({ isSubmitting: false, error: message })
      throw err
    }
  }, [])

  return { toggleActive, ...state }
}
