import type { UserDTO } from '@/core/dto/OrderDTO'

export interface OwnerAuthResult {
  ok: boolean
  ownerName?: string
  /**
   * 2026-08-03: раньше при requiresTotp от backend ApiAuthRepository просто
   * возвращал {ok: false} — пароль был верный, но UI об этом не сообщал,
   * честно говоря лишь "вход не поддержан". mfaToken — сигнал "пароль верный,
   * нужен ещё код 2FA", используется TotpChallengeForm на странице входа.
   */
  mfaToken?: string
}

export interface ChangePasswordResult {
  ok: boolean
  reason?: string
}

export interface TotpVerifyResult {
  ok: boolean
  user?: UserDTO
  reason?: string
}

export interface TotpSetupResult {
  secret: string
  provisioningUri: string
}

/**
 * 2026-08-01: изначально этот интерфейс был только про вход владельца (см.
 * ownerLogin ниже) — отсюда узкое имя. Три новых метода ниже — про ТЕКУЩУЮ
 * сессию (владельца ИЛИ сотрудника, backend не различает через один и тот
 * же `/auth/*`, определяя личность по JWT), поэтому они здесь, а не в
 * IEmployeeRepository (тот — про администрирование ЧУЖИХ учётных записей).
 *
 * Раньше logout() на фронте (useAuth.ts) был чисто локальным —
 * `setUser(null)` без единого обращения к backend: ни refresh-токен не
 * отзывался, ни access/refresh не удалялись из хранилища (httpClient.ts).
 * Токены оставались рабочими даже после нажатия "Выйти" — это и есть баг,
 * который чинят методы ниже.
 */
export interface IAuthRepository {
  ownerLogin(login: string, password: string): Promise<OwnerAuthResult>
  /** Выйти с текущего устройства — отзывает refresh-токен на backend и чистит локальное хранилище. */
  logout(): Promise<void>
  /** Выйти со ВСЕХ устройств — отзывает все refresh-токены текущего пользователя. */
  logoutAll(): Promise<void>
  /** Self-service смена собственного пароля (требует знания текущего). */
  changePassword(oldPassword: string, newPassword: string): Promise<ChangePasswordResult>

  /**
   * 2026-08-03: 2FA (TOTP) целиком существовала на backend без единого
   * UI-компонента — ownerLogin/authenticate честно отказывали с
   * "не поддерживается в этом интерфейсе", даже если пароль был верным.
   */
  /** Второй шаг входа — код из приложения-аутентификатора, после того как ownerLogin/authenticate вернул mfaToken. */
  verifyTotp(mfaToken: string, code: string): Promise<TotpVerifyResult>
  /** Включена ли 2FA у ТЕКУЩЕГО вошедшего пользователя. */
  getTotpStatus(): Promise<{ enabled: boolean }>
  /** Начать подключение 2FA — секрет и ссылку для QR-кода (генерируется на клиенте, секрет никуда не отправляется, кроме backend). */
  setupTotp(): Promise<TotpSetupResult>
  /** Подтвердить подключение 2FA первым кодом из приложения. */
  confirmTotp(code: string): Promise<{ ok: boolean; reason?: string }>
  /** Отключить 2FA — требует текущий пароль. */
  disableTotp(password: string): Promise<{ ok: boolean; reason?: string }>
}
