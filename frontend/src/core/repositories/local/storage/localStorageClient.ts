/**
 * Единая точка работы с localStorage.
 * Все Local-репозитории читают/пишут ТОЛЬКО через эту обёртку —
 * это изолирует детали сериализации (JSON.stringify/parse, обработку ошибок,
 * SSR-safety) от самих репозиториев.
 */
const PREFIX = 'moda_v2_'

export function readCollection<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    if (!raw) return fallback
    return JSON.parse(raw) as T[]
  } catch {
    return fallback
  }
}

export function writeCollection<T>(key: string, data: T[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(data))
  } catch {
    // localStorage может быть переполнен или недоступен (приватный режим) —
    // в текущей pre-backend реализации тихо игнорируем, UI не должен падать.
  }
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

/**
 * 2026-08-11: readCollection/writeCollection — только для массивов. Для
 * одиночных значений-настроек (например override сезона сайта) — эта пара.
 * Раздельно, а не `readCollection<T>(key, [fallback])[0]`, чтобы не
 * притворяться коллекцией из одного элемента там, где смысл другой.
 */
export function readValue<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeValue<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // См. writeCollection выше — та же причина, то же намеренное молчание.
  }
}

export function nowIso(): string {
  return new Date().toISOString()
}
