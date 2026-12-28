import type { EntityId, Permission, RoleName } from '@/core/domain'
import { getAuthRepository, getEmployeeRepository } from '@/core/repositories/RepositoryFactory'
import type { UserDTO } from '@/core/dto/OrderDTO'

export interface LoginResult {
  ok: boolean
  user?: UserDTO
  reason?: string
  /** См. OwnerAuthResult.mfaToken (IAuthRepository.ts) — пароль верный, нужен код 2FA. */
  mfaToken?: string
}

/**
 * Единая точка входа для логина владельца и сотрудника.
 * Возвращает UserDTO — НИКОГДА пароль или хэш. Сама проверка пароля
 * происходит внутри репозитория (см. LocalEmployeeRepository.authenticate),
 * сервис только оркестрирует и приводит результат к единому формату.
 */
class AuthServiceClass {
  async ownerLogin(login: string, password: string): Promise<LoginResult> {
    const result = await getAuthRepository().ownerLogin(login, password)
    if (!result.ok) {
      if (result.mfaToken) return { ok: false, mfaToken: result.mfaToken, reason: 'Требуется код двухфакторной аутентификации' }
      return { ok: false, reason: 'Неверный логин или пароль владельца' }
    }

    return {
      ok: true,
      user: {
        id: 'owner',
        fullName: result.ownerName ?? 'Владелец',
        login,
        role: 'owner',
        permissions: [], // владельцу не нужен permissions-массив — у него full access по флагу isOwner
        storeId: null,
        isOwner: true,
      },
    }
  }

  async employeeLogin(login: string, password: string): Promise<LoginResult> {
    const result = await getEmployeeRepository().authenticate(login, password)
    if (!result.ok || !result.employee) return { ok: false, reason: result.reason, mfaToken: result.mfaToken }

    const emp = result.employee
    return {
      ok: true,
      user: {
        id: emp.id,
        fullName: emp.fullName,
        login: emp.login,
        role: emp.role,
        permissions: emp.permissions,
        storeId: emp.storeId,
        isOwner: false,
      },
    }
  }

  canAccess(user: UserDTO | null, permission: Permission): boolean {
    if (!user) return false
    if (user.isOwner) return true
    return user.permissions.includes(permission)
  }

  /**
   * 2026-08-01: раньше "выйти" на фронте не вызывал вообще ничего на этом
   * уровне — useAuth.logout() напрямую делал setUser(null). Теперь
   * оркестрирует реальный отзыв сессии через репозиторий, как и остальные
   * методы этого сервиса.
   */
  async logout(): Promise<void> {
    return getAuthRepository().logout()
  }

  async logoutAll(): Promise<void> {
    return getAuthRepository().logoutAll()
  }

  async changePassword(oldPassword: string, newPassword: string) {
    return getAuthRepository().changePassword(oldPassword, newPassword)
  }

  async verifyTotp(mfaToken: string, code: string): Promise<LoginResult> {
    const result = await getAuthRepository().verifyTotp(mfaToken, code)
    return { ok: result.ok, user: result.user, reason: result.reason }
  }

  async getTotpStatus() {
    return getAuthRepository().getTotpStatus()
  }

  async setupTotp() {
    return getAuthRepository().setupTotp()
  }

  async confirmTotp(code: string) {
    return getAuthRepository().confirmTotp(code)
  }

  async disableTotp(password: string) {
    return getAuthRepository().disableTotp(password)
  }
}

export const AuthService = new AuthServiceClass()
