'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useCallback } from 'react'
import { AuthService } from '@/core/services'
import { SESSION_EXPIRED_EVENT, markSessionExpired } from '@/lib/sessionEvents'
import type { UserDTO } from '@/core/dto/OrderDTO'
import type { Permission } from '@/core/domain'

/**
 * Сессия — ЕДИНСТВЕННОЕ, что переживает перезагрузку страницы.
 * Здесь хранится UserDTO (без пароля/хэша) — то же самое, что после
 * подключения backend будет декодировано из JWT на клиенте.
 * Сам логин/пароль никогда не попадает в этот store — он уходит
 * в AuthService.ownerLogin/employeeLogin и обратно не возвращается.
 */
interface SessionState {
  user: UserDTO | null
  setUser: (user: UserDTO | null) => void
}

const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      user: null,
      setUser: (user) => set({ user }),
    }),
    { name: 'moda_session' }
  )
)

/**
 * 23.10.2026: сессию могут потерять "снизу" — токены стёрты, потому что
 * refresh окончательно отклонён (см. `SESSION_EXPIRED_EVENT` в
 * `core/repositories/api/httpClient.ts`: "зомби-админка" с вечными 403).
 * Сохранённый здесь пользователь при этом остаётся и держит админку
 * "открытой". Слушаем событие на уровне модуля (а не в хуке): стор один на
 * всё приложение, и сбросить его нужно независимо от того, смонтирован ли
 * сейчас хоть один компонент с `useAuth`. Повторные вызовы безвредны — без
 * пользователя обработчик ничего не делает.
 */
if (typeof window !== 'undefined') {
  window.addEventListener(SESSION_EXPIRED_EVENT, () => {
    const { user, setUser } = useSessionStore.getState()
    if (!user) return
    // 24.10.2026: `role === 'owner'`, а не только `isOwner`. Сессия владельца,
    // выданная старым backend'ом, имеет роль owner, но isOwner=false (см.
    // AdminForbiddenBanner) — по одному isOwner такого владельца отправляло на
    // форму входа СОТРУДНИКОВ (найдено проверкой в браузере).
    markSessionExpired(user.isOwner || user.role === 'owner' ? 'owner' : 'employee')
    setUser(null)
  })
}

export function useAuth() {
  const { user, setUser } = useSessionStore()

  const loginAsOwner = useCallback(async (login: string, password: string) => {
    const result = await AuthService.ownerLogin(login, password)
    if (result.ok && result.user) setUser(result.user)
    return result
  }, [setUser])

  const loginAsEmployee = useCallback(async (login: string, password: string) => {
    const result = await AuthService.employeeLogin(login, password)
    if (result.ok && result.user) setUser(result.user)
    return result
  }, [setUser])

  /**
   * 2026-08-01: раньше это был просто `setUser(null)` — ни backend, ни
   * локальное хранилище токенов (httpClient.ts) вообще не трогались.
   * Access/refresh-токены оставались рабочими даже после нажатия "Выйти".
   * Теперь реально отзывает сессию (см. AuthService.logout →
   * ApiAuthRepository.logout — best-effort к backend + обязательная
   * локальная очистка).
   */
  const logout = useCallback(async () => {
    await AuthService.logout()
    setUser(null)
  }, [setUser])

  const logoutAll = useCallback(async () => {
    await AuthService.logoutAll()
    setUser(null)
  }, [setUser])

  const changePassword = useCallback((oldPassword: string, newPassword: string) => {
    return AuthService.changePassword(oldPassword, newPassword)
  }, [])

  /** Второй шаг входа после того, как loginAsOwner/loginAsEmployee вернул mfaToken. */
  const verifyTotp = useCallback(async (mfaToken: string, code: string) => {
    const result = await AuthService.verifyTotp(mfaToken, code)
    if (result.ok && result.user) setUser(result.user)
    return result
  }, [setUser])

  const getTotpStatus = useCallback(() => AuthService.getTotpStatus(), [])
  const setupTotp = useCallback(() => AuthService.setupTotp(), [])
  const confirmTotp = useCallback((code: string) => AuthService.confirmTotp(code), [])
  const disableTotp = useCallback((password: string) => AuthService.disableTotp(password), [])

  const can = useCallback((permission: Permission) => AuthService.canAccess(user, permission), [user])

  return {
    user,
    isAuthenticated: !!user,
    isOwner: user?.isOwner ?? false,
    loginAsOwner,
    loginAsEmployee,
    logout,
    logoutAll,
    changePassword,
    verifyTotp,
    getTotpStatus,
    setupTotp,
    confirmTotp,
    disableTotp,
    can,
  }
}
