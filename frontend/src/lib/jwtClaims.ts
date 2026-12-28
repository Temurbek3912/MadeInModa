/**
 * 24.10.2026 — прочитать, что сервер на самом деле записал в access-токен
 * (роль, признак владельца, число прав). Нужно ТОЛЬКО для диагностики 403
 * (`AdminForbiddenBanner`): сохранённый в браузере пользователь (`moda_session`)
 * и токен — два независимых хранилища и могут расходиться, а отказ выдаёт
 * сервер по токену, не по сохранённому пользователю.
 *
 * Токен НЕ проверяется и не используется для решений о доступе — подпись
 * проверяет только backend; здесь это просто чтение полезной нагрузки для
 * показа человеку. Ключ хранилища продублирован из
 * `core/repositories/api/httpClient.ts` намеренно: lib/ не должен
 * импортировать репозитории (слои проекта).
 */
const ACCESS_TOKEN_STORAGE_KEY = 'moda_access_token'

export interface AccessTokenClaims {
  role: string | null
  isOwner: boolean
  permissionsCount: number
}

export function readAccessTokenClaims(): AccessTokenClaims | null {
  try {
    const token = window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)
    const payload = token?.split('.')[1]
    if (!payload) return null
    // base64url → base64; в нагрузке есть кириллическое имя, но нужные нам
    // поля ASCII, поэтому декодировать UTF-8 здесь не требуется.
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const claims = JSON.parse(json) as { role?: unknown; is_owner?: unknown; permissions?: unknown }
    return {
      role: typeof claims.role === 'string' ? claims.role : null,
      isOwner: claims.is_owner === true,
      permissionsCount: Array.isArray(claims.permissions) ? claims.permissions.length : 0,
    }
  } catch {
    return null
  }
}
