/**
 * Единая точка HTTP-запросов к FastAPI backend (интеграция frontend+backend).
 * Все Api-репозитории идут только через эту функцию — здесь и только здесь
 * добавляется заголовок Authorization с JWT, обрабатывается истечение
 * access-токена (автоматический refresh + повтор запроса один раз), и
 * задаётся базовый URL.
 *
 * Формат ошибок backend — {"error": {"code", "message", "details"}}
 * (app/main.py: _error_response), не FastAPI-дефолтный {"detail": ...} —
 * распаковывается здесь в ApiError с сохранением машиночитаемого `code`
 * (например, "insufficient_stock", "coupon_invalid" — см. волну 1 бэкенда),
 * чтобы вызывающий код мог реагировать на конкретную причину, а не только
 * на текст сообщения.
 */
/**
 * 2026-08-01: раньше здесь был только NEXT_PUBLIC_API_URL — единственная
 * причина, по которой в едином docker-compose.yml (см. корень проекта)
 * приходилось выбирать между "сборка frontend гарантированно достучится
 * до backend" (нужно имя сервиса `backend`) и "сайт реально работает у
 * посетителя в браузере" (нужен настоящий адрес/домен) — Next.js встраивает
 * NEXT_PUBLIC_* в бандл один раз, одно и то же значение шло и туда, и туда.
 *
 * INTERNAL_API_URL — обычная (НЕ NEXT_PUBLIC_) переменная: Next.js никогда
 * не вшивает такие в клиентский бандл, поэтому её можно безопасно задать
 * ТОЛЬКО для серверного контекста (generateStaticParams при сборке,
 * generateMetadata и Server Components в рантайме) — например,
 * http://backend:8000/api/v1 внутри Docker-сети. Браузер продолжает
 * получать ровно NEXT_PUBLIC_API_URL, как и раньше — эта переменная не
 * добавляет нового способа что-то сломать, только явную возможность развести
 * два разных адреса, где раньше был вынужден один на оба случая.
 *
 * Необязательная: если INTERNAL_API_URL не задан, сервер использует
 * NEXT_PUBLIC_API_URL — поведение для всех существующих (не-Docker)
 * сценариев запуска не меняется.
 */
import { SESSION_EXPIRED_EVENT, FORBIDDEN_EVENT, type ForbiddenDetail } from '@/lib/sessionEvents'

export const API_BASE_URL =
  (typeof window === 'undefined' ? process.env.INTERNAL_API_URL : undefined) ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:8000/api/v1'

const ACCESS_TOKEN_KEY = 'moda_access_token'
const REFRESH_TOKEN_KEY = 'moda_refresh_token'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public details?: unknown
  ) {
    super(message)
  }
}

/**
 * 2026-08-28, раздел 12 ТЗ: `ApiError.message` для 422 всегда был общим
 * ("Ошибка валидации входных данных") — конкретная причина (например,
 * "Похоже на неполный номер телефона" из новых валидаторов, см.
 * app/schemas/validators.py) лежала в `details[0].msg`, но нигде не
 * доставалась и не показывалась. Формы просто извиняются перед человеком,
 * не объясняя, что не так — эта функция достаёт первое понятное сообщение,
 * если оно есть.
 */
export function firstValidationMessage(err: unknown): string | null {
  if (!(err instanceof ApiError) || err.code !== 'validation_error' || !Array.isArray(err.details)) return null
  const first = err.details[0]
  if (first && typeof first === 'object' && 'msg' in first && typeof (first as { msg: unknown }).msg === 'string') {
    // Pydantic кладёт для наших AfterValidator-ов "Value error, <текст>" — убираем техническую приставку.
    return (first as { msg: string }).msg.replace(/^Value error,\s*/, '')
  }
  return null
}

// --- Хранение токенов -------------------------------------------------------
// localStorage (не httpOnly cookie) — тот же выбор, что уже был заложен в
// исходном httpClient.ts (getAccessToken читал именно localStorage).
// Известный компромисс: уязвимо к XSS-краже токена сильнее, чем httpOnly
// cookie + CSRF-защита; смена на cookie-сессии — отдельная задача на
// будущее (потребовала бы также правок на backend: сейчас Authorization
// header, не cookie, см. README backend — раздел "Безопасность").

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(ACCESS_TOKEN_KEY)
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(REFRESH_TOKEN_KEY)
}

export function setTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
  window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
}

export function clearTokens(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(ACCESS_TOKEN_KEY)
  window.localStorage.removeItem(REFRESH_TOKEN_KEY)
}

/**
 * 23.10.2026 — "ЗОМБИ-АДМИНКА": сессия умерла, а админка выглядит живой.
 *
 * Владелец прислал скриншот: консоль, полная повторяющихся `403` на
 * `/orders`, `/employees`, `/sales-records`, `/holidays` (опрос заказов идёт
 * каждые 20 секунд — отсюда повторы). Воспроизведено вживую: вход владельца
 * → refresh-токен потерян (смена JWT_SECRET_KEY, `docker compose down -v`,
 * истёкшие 30 дней, сброс Redis…) → access-токен (15 мин) истекает →
 * `401` → `/auth/refresh` тоже `401` → `clearTokens()` стирает токены из
 * localStorage — НО "кто вошёл" хранится ОТДЕЛЬНО (zustand-persist
 * `moda_session` в `useAuth.ts`), и его никто не трогал. `AdminGuard`
 * смотрит именно на него → показывает админку как ни в чём не бывало, а
 * каждый следующий запрос уходит БЕЗ токена. Backend на запрос без токена
 * отвечает `403 "Not authenticated"` (сознательно НЕ 401 — см.
 * `_ForbiddenHTTPBearer` в backend/app/core/deps.py, на 403 завязан весь
 * набор тестов), а клиент обновляет токен только по 401 — то есть цикл
 * замыкался навсегда: ни refresh, ни редирект на вход, ни понятного
 * сообщения. Снаружи это выглядело как "нет прав", хотя права ни при чём.
 *
 * Теперь, когда сессия ОКОНЧАТЕЛЬНО потеряна, httpClient сообщает об этом
 * событием — `useAuth` его слушает, сбрасывает сохранённого пользователя,
 * и `AdminGuard` сам отправляет на экран входа с пояснением.
 */
function notifySessionExpired(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}

// --- Дедупликация одновременных refresh-запросов ----------------------------
// Если несколько запросов ловят 401 одновременно (например, каталог +
// избранное на одной странице), каждый не должен дёргать /auth/refresh
// отдельно — refresh-токен ротируется backend'ом при каждом использовании
// (волна 0 backend: "старый инвалидируется при каждом обновлении"), поэтому
// параллельные refresh-вызовы с ОДНИМ и тем же refresh-токеном привели бы к
// тому, что все, кроме первого, получили бы 401 replay-защиты. Один общий
// in-flight promise на все параллельные 401 — только один реальный вызов
// /auth/refresh.
//
// 23.10.2026: результат теперь трёхзначный, а не boolean — "сервер ОТКАЗАЛ"
// (401/403: refresh-токен отозван/просрочен/подпись не сходится — сессия
// мертва, вход заново неизбежен) и "сервер не ответил по-человечески"
// (сеть, 5xx, 429 — сессия, возможно, жива, просто сейчас не достучаться)
// раньше были неразличимы, и ЛЮБОЙ сбой стирал токены. Разлогинивать
// человека из-за того, что на секунду моргнула сеть, нельзя.
type RefreshOutcome = 'ok' | 'rejected' | 'unreachable' | 'none'

let refreshPromise: Promise<'ok' | 'rejected' | 'unreachable'> | null = null

async function refreshTokens(): Promise<RefreshOutcome> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return 'none'

  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res): Promise<'ok' | 'rejected' | 'unreachable'> => {
        if (res.status === 401 || res.status === 403) return 'rejected'
        if (!res.ok) return 'unreachable'
        const body = await res.json()
        setTokens(body.tokens.accessToken, body.tokens.refreshToken)
        return 'ok'
      })
      .catch((): 'unreachable' => 'unreachable')
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export async function parseErrorBody(response: Response): Promise<{
  message: string
  code?: string
  details?: unknown
}> {
  const body = await response.json().catch(() => ({}))
  // Формат backend: {"error": {"code", "message", "details"}}. FastAPI сам
  // генерирует {"detail": ...} для необработанных ошибок раньше, чем
  // приложение успевает вмешаться (например, 404 на несуществующий роут) —
  // оба варианта распознаются здесь ради надёжности.
  if (body?.error) {
    return { message: body.error.message ?? 'Request failed', code: body.error.code, details: body.error.details }
  }
  if (typeof body?.detail === 'string') {
    return { message: body.detail }
  }
  return { message: `Request failed (${response.status})` }
}

export async function httpClient<T>(path: string, options: RequestInit = {}, _isRetry = false): Promise<T> {
  const token = getAccessToken()
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  // "Сессия потеряна" бывает двух видов (см. SESSION_EXPIRED_EVENT выше):
  //   • 401 — токен был, но просрочен/недействителен;
  //   • 403 при ОТСУТСТВИИ токена в запросе — backend на "нет заголовка
  //     Authorization" отвечает именно 403 "Not authenticated", не 401. Это
  //     то, что получает каждый запрос после `clearTokens()`. 403 С токеном
  //     в запросе — настоящее "нет прав", его здесь НЕ трогаем.
  // Только в браузере: серверный рендер токенов не имеет по определению.
  const missingToken = response.status === 403 && !token && typeof window !== 'undefined'
  if ((response.status === 401 || missingToken) && !_isRetry) {
    const outcome = await refreshTokens()
    if (outcome === 'ok') {
      return httpClient<T>(path, options, true)
    }
    if (outcome === 'rejected') {
      clearTokens()
      notifySessionExpired()
      throw new ApiError(401, 'Сессия истекла, войдите заново', 'unauthorized')
    }
    if (outcome === 'none' && missingToken) {
      // Ни access, ни refresh — сессии нет вообще. Если локально ещё помнят,
      // что кто-то "вошёл" (persist-стор), пусть забудет; для гостя без
      // сессии событие — безвредный no-op.
      notifySessionExpired()
    }
    // 'unreachable' (сеть/5xx/429) и 401 без refresh-токена (например, неверный
    // пароль на самом входе) — как и раньше: обычная ошибка ответа ниже, токены
    // не трогаем.
  }

  if (!response.ok) {
    const { message, code, details } = await parseErrorBody(response)
    // 403 С токеном — "узнали, но прав нет": сообщаем админке, чтобы она показала
    // причину на экране (см. FORBIDDEN_EVENT в lib/sessionEvents.ts). 403 БЕЗ
    // токена сюда не попадает по смыслу — он обработан выше как потерянная сессия.
    if (response.status === 403 && token && typeof window !== 'undefined') {
      // Все исключения нашего backend'а проходят через `_error_response` и несут
      // `error.code`; ответ без него — не от нашего сервера (см. ForbiddenDetail).
      const detail: ForbiddenDetail = {
        message,
        path: path.split('?')[0],
        fromBackend: typeof code === 'string',
        code,
        apiBase: API_BASE_URL,
      }
      window.dispatchEvent(new CustomEvent<ForbiddenDetail>(FORBIDDEN_EVENT, { detail }))
    }
    throw new ApiError(response.status, message, code, details)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return response.json() as Promise<T>
}
