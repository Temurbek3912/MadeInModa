import type { BaseEntity, Locale } from './shared/primitives'

export interface Customer extends BaseEntity {
  fullName: string
  email: string
  phone?: string
  preferredLocale: Locale
  /** 2026-07: вход через Google — фото профиля из Google-аккаунта, если есть. */
  avatarUrl?: string
  /**
   * 2026-08-11, Telegram-интеграция: подключил ли покупатель Telegram-бота
   * для уведомлений (см. CustomerAuthService.getTelegramLink). undefined у
   * заказов до этой фичи — как и остальные optional-поля этого файла.
   */
  telegramConnected?: boolean
  // passwordHash НИКОГДА не входит в это поле — оно живёт только на backend.
  // Frontend получает Customer без какого-либо секрета.
}
