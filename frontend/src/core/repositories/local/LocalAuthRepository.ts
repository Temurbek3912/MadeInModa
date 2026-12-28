import type { IAuthRepository, OwnerAuthResult, ChangePasswordResult, TotpVerifyResult, TotpSetupResult } from '../interfaces/IAuthRepository'

/**
 * Владелец захардкожен здесь только для офлайн/демо-режима
 * (NEXT_PUBLIC_REPO_MODE=local, без backend вообще). По умолчанию
 * используется ApiAuthRepository — POST /auth/owner-login, владелец
 * создаётся администратором напрямую в БД, а не лежит в коде.
 */
const OWNER_CREDENTIALS = {
  login: 'owner',
  password: 'moda2025owner',
  fullName: 'Темурбек Юсупов',
}

export class LocalAuthRepository implements IAuthRepository {
  async ownerLogin(login: string, password: string): Promise<OwnerAuthResult> {
    if (login === OWNER_CREDENTIALS.login && password === OWNER_CREDENTIALS.password) {
      return { ok: true, ownerName: OWNER_CREDENTIALS.fullName }
    }
    return { ok: false }
  }

  /** Офлайн-демо — нет настоящей сессии на backend, которую нужно отзывать. */
  async logout(): Promise<void> {}

  async logoutAll(): Promise<void> {}

  /**
   * Демо-режим умеет проверить только пароль владельца (единственный
   * реальный, проверяемый локальный секрет, которым владеет этот файл —
   * см. докстринг IAuthRepository.ts). Смена пароля вошедшего сотрудника
   * в офлайн-демо не поддержана — это не настоящее ограничение продукта,
   * только этого демо-хранилища, реальный (`api`) режим работает полностью.
   */
  async changePassword(oldPassword: string, newPassword: string): Promise<ChangePasswordResult> {
    if (oldPassword !== OWNER_CREDENTIALS.password) {
      return { ok: false, reason: 'Неверный текущий пароль' }
    }
    OWNER_CREDENTIALS.password = newPassword
    return { ok: true }
  }

  /** Демо-режим: 2FA не поддержана — нет backend, который бы её реально хранил и проверял. */
  async verifyTotp(): Promise<TotpVerifyResult> {
    return { ok: false, reason: 'Двухфакторная аутентификация недоступна в демо-режиме' }
  }

  async getTotpStatus(): Promise<{ enabled: boolean }> {
    return { enabled: false }
  }

  async setupTotp(): Promise<TotpSetupResult> {
    throw new Error('Двухфакторная аутентификация недоступна в демо-режиме')
  }

  async confirmTotp(): Promise<{ ok: boolean; reason?: string }> {
    return { ok: false, reason: 'Двухфакторная аутентификация недоступна в демо-режиме' }
  }

  async disableTotp(): Promise<{ ok: boolean; reason?: string }> {
    return { ok: false, reason: 'Двухфакторная аутентификация недоступна в демо-режиме' }
  }
}
