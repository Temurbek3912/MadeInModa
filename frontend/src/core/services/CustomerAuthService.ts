/**
 * 2026-07: вход покупателей через Google. Намеренно НЕ через
 * RepositoryFactory/ICustomerRepository — в отличие от товаров/заказов, у
 * входа через Google нет осмысленного local-режима (нельзя честно
 * подделать проверку личности офлайн), поэтому здесь просто прямой вызов
 * customerHttpClient, с явной проверкой isLocalMode() вместо тихой подмены.
 */
import { customerHttpClient, setCustomerTokens, clearCustomerTokens, getCustomerRefreshToken } from '@/core/repositories/api/customerHttpClient'
import { isLocalMode } from '@/core/repositories/RepositoryFactory'
import type { Customer } from '@/core/domain'

interface CustomerTokenPair {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
}

interface CustomerAuthResponse {
  customer: Customer
  tokens: CustomerTokenPair
}

export class DemoModeError extends Error {
  constructor() {
    super('Вход через Google недоступен в демо-режиме (нет реального backend).')
  }
}

class CustomerAuthServiceClass {
  async signInWithGoogle(idToken: string): Promise<Customer> {
    if (isLocalMode()) throw new DemoModeError()
    const res = await customerHttpClient<CustomerAuthResponse>('/auth/customer/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    })
    setCustomerTokens(res.tokens.accessToken, res.tokens.refreshToken)
    return res.customer
  }

  /** Восстановление сессии при загрузке приложения — null, если не вошёл (не бросает ошибку). */
  async getCurrentCustomer(): Promise<Customer | null> {
    if (isLocalMode() || !getCustomerRefreshToken()) return null
    try {
      return await customerHttpClient<Customer>('/auth/customer/me')
    } catch {
      return null
    }
  }

  async logout(): Promise<void> {
    const refreshToken = getCustomerRefreshToken()
    clearCustomerTokens() // сразу, локально — не ждём ответа сервера, чтобы UI не завис, если сеть недоступна
    if (refreshToken) {
      try {
        await customerHttpClient('/auth/customer/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        })
      } catch {
        // Токен уже отозван на клиенте выше — ошибка сети/backend здесь не критична.
      }
    }
  }

  /**
   * 2026-08-11, Telegram-интеграция: GET /auth/customer/telegram-link —
   * требует вошедшего покупателя (тот же customerHttpClient, что и
   * остальные методы этого класса). Диплинк одноразовый (см. докстринг
   * backend-эндпоинта) — вызывать по клику на кнопку, не заранее.
   */
  /**
   * 2026-08-11, Telegram-интеграция: POST /auth/customer/telegram-link.
   *
   * 23.08.2026, ИСПРАВЛЕНИЕ: раньше здесь был GET — неверно, реальный
   * роут зарегистрирован как `@router.post(...)` в
   * customer_auth.py, я ошибся на слово "получить" в докстринге ("Получить
   * диплинк") и понадеялся на RESTful-конвенцию вместо проверки декоратора.
   * С GET это было бы 405 Method Not Allowed в проде. POST здесь и
   * семантически корректнее: эндпоинт не идемпотентен — каждый вызов
   * порождает НОВЫЙ одноразовый токен и инвалидирует предыдущий (см.
   * докстринг backend-эндпоинта), а GET обязан быть без побочных эффектов.
   */
  async getTelegramLink(): Promise<string> {
    if (isLocalMode()) throw new Error('Telegram-уведомления недоступны в демо-режиме (нет реального backend).')
    const res = await customerHttpClient<{ deepLink: string }>('/auth/customer/telegram-link', {
      method: 'POST',
    })
    return res.deepLink
  }
}

export const CustomerAuthService = new CustomerAuthServiceClass()
