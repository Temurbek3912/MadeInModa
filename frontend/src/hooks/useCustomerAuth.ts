'use client'
import { create } from 'zustand'
import { useEffect } from 'react'
import { CustomerAuthService } from '@/core/services'
import type { Customer } from '@/core/domain'

interface CustomerAuthState {
  customer: Customer | null
  isLoading: boolean
  isRestored: boolean
  setCustomer: (customer: Customer | null) => void
  setLoading: (loading: boolean) => void
  setRestored: () => void
}

/**
 * Только состояние — сама логика (вызовы customerHttpClient, хранение
 * токенов) в CustomerAuthService. Стор не persist — сессия восстанавливается
 * заново при каждой загрузке приложения через getCurrentCustomer()
 * (источник истины — токен в localStorage + реальный /auth/customer/me,
 * не кэш zustand, который мог устареть).
 */
const useCustomerAuthStore = create<CustomerAuthState>()((set) => ({
  customer: null,
  isLoading: true,
  isRestored: false,
  setCustomer: (customer) => set({ customer }),
  setLoading: (isLoading) => set({ isLoading }),
  setRestored: () => set({ isRestored: true }),
}))

let restorePromise: Promise<void> | null = null

/**
 * 05.11.2026: id вошедшего покупателя БЕЗ подписки на стор (не хук). Нужен местам, которым достаточно знать
 * «кто сейчас» в момент действия (например, переключить избранное), и которые не должны перерисовываться
 * при каждом изменении сессии — карточка товара, которых на странице десятки.
 */
export function getCurrentCustomerId(): string | null {
  return useCustomerAuthStore.getState().customer?.id ?? null
}

/**
 * Сессия покупателя (вход через Google). Используется и в Header (показать
 * аватар/имя вместо иконки входа), и на /account, и при первом входе — для
 * переноса анонимного избранного на реальный customerId (см. useFavorites.ts).
 */
export function useCustomerAuth() {
  const { customer, isLoading, isRestored, setCustomer, setLoading, setRestored } = useCustomerAuthStore()

  useEffect(() => {
    if (isRestored) return
    // Модульный promise — если несколько компонентов монтируют этот хук
    // одновременно (Header + страница), реальный запрос /auth/customer/me
    // уходит только один раз, а не по разу на каждый компонент.
    if (!restorePromise) {
      restorePromise = CustomerAuthService.getCurrentCustomer()
        .then((c) => setCustomer(c))
        .finally(() => {
          setLoading(false)
          setRestored()
        })
    }
  }, [isRestored, setCustomer, setLoading, setRestored])

  async function signInWithGoogle(idToken: string): Promise<Customer> {
    const signedIn = await CustomerAuthService.signInWithGoogle(idToken)
    setCustomer(signedIn)
    return signedIn
  }

  async function logout(): Promise<void> {
    await CustomerAuthService.logout()
    setCustomer(null)
  }

  return { customer, isLoading, isLoggedIn: customer !== null, signInWithGoogle, logout }
}
