import type { IAuthRepository, OwnerAuthResult, ChangePasswordResult, TotpVerifyResult, TotpSetupResult } from '@/core/repositories/interfaces/IAuthRepository'
import type { UserDTO } from '@/core/dto/OrderDTO'
import { ApiError, httpClient, setTokens, clearTokens, getRefreshToken } from './httpClient'

/** См. докстринг ApiEmployeeRepository.authenticate() — тот же принцип (токены как побочный эффект). */
export class ApiAuthRepository implements IAuthRepository {
  async ownerLogin(login: string, password: string): Promise<OwnerAuthResult> {
    try {
      const result = await httpClient<{
        ok: boolean
        user?: { fullName: string }
        tokens?: { accessToken: string; refreshToken: string }
        requiresTotp?: boolean
        mfaToken?: string
      }>('/auth/owner-login', { method: 'POST', body: JSON.stringify({ login, password }) })

      if (result.requiresTotp) {
        // 2026-08-03: раньше здесь возвращался просто {ok: false} — пароль
        // был верным, но пользователь видел то же самое "неверный логин
        // или пароль", что и при реальной ошибке. mfaToken передаётся
        // дальше — страница входа сама решает, показать ли шаг ввода кода.
        return { ok: false, mfaToken: result.mfaToken }
      }
      if (!result.tokens || !result.user) {
        return { ok: false }
      }
      setTokens(result.tokens.accessToken, result.tokens.refreshToken)
      return { ok: true, ownerName: result.user.fullName }
    } catch {
      return { ok: false }
    }
  }

  /**
   * 2026-08-01: раньше "выйти" на фронте не отзывало НИЧЕГО — ни на
   * backend (refresh-токен оставался рабочим), ни локально (access/refresh
   * оставались в хранилище httpClient.ts). Теперь: отзываем refresh-токен
   * на backend (best-effort — если запрос не удался, всё равно чистим
   * локальное хранилище, иначе человек не смог бы выйти вообще при
   * недоступном backend), затем удаляем оба токена локально.
   */
  async logout(): Promise<void> {
    const refreshToken = getRefreshToken()
    if (refreshToken) {
      try {
        await httpClient<void>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) })
      } catch {
        // best-effort — см. докстринг выше
      }
    }
    clearTokens()
  }

  async logoutAll(): Promise<void> {
    try {
      await httpClient<void>('/auth/logout-all', { method: 'POST' })
    } catch {
      // best-effort — см. докстринг logout() выше
    }
    clearTokens()
  }

  async changePassword(oldPassword: string, newPassword: string): Promise<ChangePasswordResult> {
    try {
      const result = await httpClient<{
        ok: boolean
        tokens: { accessToken: string; refreshToken: string }
      }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword, newPassword }),
      })
      // Backend отзывает все ОСТАЛЬНЫЕ сессии и выдаёт этой новую пару токенов
      // (см. докстринг change_password на backend) — обязательно сохранить их,
      // иначе следующий же запрос с этого устройства отвалится с 401.
      setTokens(result.tokens.accessToken, result.tokens.refreshToken)
      return { ok: true }
    } catch (err) {
      return { ok: false, reason: err instanceof ApiError ? err.message : 'Не удалось сменить пароль' }
    }
  }

  async verifyTotp(mfaToken: string, code: string): Promise<TotpVerifyResult> {
    try {
      const result = await httpClient<{ ok: boolean; user: UserDTO; tokens: { accessToken: string; refreshToken: string } }>(
        '/auth/2fa/verify',
        { method: 'POST', body: JSON.stringify({ mfaToken, code }) }
      )
      setTokens(result.tokens.accessToken, result.tokens.refreshToken)
      return { ok: true, user: result.user }
    } catch (err) {
      return { ok: false, reason: err instanceof ApiError ? err.message : 'Неверный код' }
    }
  }

  async getTotpStatus(): Promise<{ enabled: boolean }> {
    return httpClient<{ enabled: boolean }>('/auth/2fa/status')
  }

  async setupTotp(): Promise<TotpSetupResult> {
    return httpClient<TotpSetupResult>('/auth/2fa/setup', { method: 'POST' })
  }

  async confirmTotp(code: string): Promise<{ ok: boolean; reason?: string }> {
    try {
      await httpClient<void>('/auth/2fa/confirm', { method: 'POST', body: JSON.stringify({ code }) })
      return { ok: true }
    } catch (err) {
      return { ok: false, reason: err instanceof ApiError ? err.message : 'Неверный код' }
    }
  }

  async disableTotp(password: string): Promise<{ ok: boolean; reason?: string }> {
    try {
      await httpClient<void>('/auth/2fa/disable', { method: 'POST', body: JSON.stringify({ password }) })
      return { ok: true }
    } catch (err) {
      return { ok: false, reason: err instanceof ApiError ? err.message : 'Не удалось отключить 2FA' }
    }
  }
}
