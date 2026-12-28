/**
 * 2026-07: параллель httpClient.ts, но для сессии покупателя (вход через
 * Google), не сотрудника. Отдельные ключи localStorage и отдельный
 * refresh-эндпоинт (`/auth/customer/refresh`, не `/auth/refresh`) —
 * зеркалит решение backend'а завести CUSTOMER_ACCESS/CUSTOMER_REFRESH как
 * отдельные типы токенов (см. app/core/security.py): у покупателя и
 * сотрудника разные сессии, и они не должны путаться местами ни на
 * backend, ни здесь.
 *
 * Код дедупликации refresh-запросов и обработки 401 — тот же паттерн, что
 * и в httpClient.ts (см. комментарии там), просто с других констант.
 */
import { API_BASE_URL, ApiError, parseErrorBody } from './httpClient'

const CUSTOMER_ACCESS_TOKEN_KEY = 'moda_customer_access_token'
const CUSTOMER_REFRESH_TOKEN_KEY = 'moda_customer_refresh_token'

export function getCustomerAccessToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(CUSTOMER_ACCESS_TOKEN_KEY)
}

export function getCustomerRefreshToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(CUSTOMER_REFRESH_TOKEN_KEY)
}

export function setCustomerTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(CUSTOMER_ACCESS_TOKEN_KEY, accessToken)
  window.localStorage.setItem(CUSTOMER_REFRESH_TOKEN_KEY, refreshToken)
}

export function clearCustomerTokens(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(CUSTOMER_ACCESS_TOKEN_KEY)
  window.localStorage.removeItem(CUSTOMER_REFRESH_TOKEN_KEY)
}

export function isCustomerLoggedIn(): boolean {
  return getCustomerAccessToken() !== null
}

let refreshPromise: Promise<boolean> | null = null

async function refreshCustomerTokens(): Promise<boolean> {
  const refreshToken = getCustomerRefreshToken()
  if (!refreshToken) return false

  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/customer/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        if (!res.ok) return false
        const body = await res.json()
        setCustomerTokens(body.tokens.accessToken, body.tokens.refreshToken)
        return true
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export async function customerHttpClient<T>(
  path: string,
  options: RequestInit = {},
  _isRetry = false
): Promise<T> {
  const token = getCustomerAccessToken()

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  if (response.status === 401 && !_isRetry && getCustomerRefreshToken()) {
    const refreshed = await refreshCustomerTokens()
    if (refreshed) {
      return customerHttpClient<T>(path, options, true)
    }
    clearCustomerTokens()
    throw new ApiError(401, 'Сессия истекла, войдите заново', 'unauthorized')
  }

  if (!response.ok) {
    const { message, code, details } = await parseErrorBody(response)
    throw new ApiError(response.status, message, code, details)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return response.json() as Promise<T>
}
