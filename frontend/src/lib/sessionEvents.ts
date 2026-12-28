/**
 * 23.10.2026 — связка между слоем HTTP (`httpClient.ts`) и слоем сессии
 * (`hooks/useAuth.ts`, `AdminGuard`), которые по архитектуре проекта
 * (components → hooks → services → repositories) не должны импортировать
 * друг друга. Нейтральный модуль без зависимостей: только имя события и
 * запоминание "почему человека выкинуло на экран входа".
 *
 * Зачем — см. длинный комментарий у `SESSION_EXPIRED_EVENT` в
 * `core/repositories/api/httpClient.ts` ("зомби-админка": токены стёрты, а
 * сохранённый пользователь остался, и админка вечно получала 403).
 */

/** Диспатчится на `window`, когда сессия сотрудника/владельца окончательно потеряна. */
export const SESSION_EXPIRED_EVENT = 'moda:session-expired'

/**
 * 24.10.2026: 403 С токеном в запросе = "сервер вас узнал, но прав нет". Это
 * принципиально другая ситуация, чем потерянная сессия (см. выше), и по
 * консоли браузера её не отличить от неё (там виден только статус 403) —
 * владелец трижды присылал одни и те же скриншоты с 403, а причину
 * (сессия владельца БЕЗ прав — старый backend/вход через форму сотрудника)
 * по ним нельзя было установить. `httpClient` теперь сообщает о таком отказе
 * событием, а админка (`AdminForbiddenBanner`) показывает причину прямо на
 * экране.
 */
export const FORBIDDEN_EVENT = 'moda:forbidden'

export interface ForbiddenDetail {
  /** Текст ответа сервера (например, «Недостаточно прав: требуется 'orders.view'»). */
  message: string
  /** Путь запроса без query, например `/orders`. */
  path: string
  /**
   * 24.10.2026 (вторая правка): пришёл ли отказ в формате ошибок НАШЕГО backend'а
   * (`{"error": {"code": …}}`, см. `_error_response` в backend/app/main.py).
   * Любой 403 нашего сервера — всегда в этом формате (`forbidden` — нет прав,
   * `http_error` — «Not authenticated»). Если формата нет, на запрос ответил
   * НЕ наш сервер: другая программа на этом порту, прокси, антивирус.
   */
  fromBackend: boolean
  /** Код ошибки из ответа (`forbidden`, `http_error`…), если он был. */
  code?: string
  /** Адрес, на который ушёл запрос (`API_BASE_URL`) — чтобы было видно, КТО отвечал. */
  apiBase: string
}

const FLAG_KEY = 'moda_session_expired'

export type ExpiredRole = 'owner' | 'employee'

/**
 * sessionStorage (не localStorage): подсказка нужна только до ближайшего
 * входа в этой же вкладке, пережить закрытие браузера ей незачем. Всё в
 * try/catch — приватный режим/заблокированное хранилище не должны ронять
 * выход из сессии.
 */
export function markSessionExpired(role: ExpiredRole): void {
  try {
    window.sessionStorage.setItem(FLAG_KEY, role)
  } catch {
    /* подсказка необязательна */
  }
}

/** Кем был вошедший до потери сессии (чтобы отправить на ПРАВИЛЬНУЮ форму входа) — или null. */
export function peekSessionExpired(): ExpiredRole | null {
  try {
    const v = window.sessionStorage.getItem(FLAG_KEY)
    return v === 'owner' || v === 'employee' ? v : null
  } catch {
    return null
  }
}

export function clearSessionExpired(): void {
  try {
    window.sessionStorage.removeItem(FLAG_KEY)
  } catch {
    /* см. выше */
  }
}
