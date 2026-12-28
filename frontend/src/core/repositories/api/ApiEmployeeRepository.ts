import type { Employee } from '@/core/domain'
import type {
  IEmployeeRepository,
  EmployeeCreateInput,
  EmployeeUpdateInput,
  EmployeeAuthResult,
} from '@/core/repositories/interfaces/IEmployeeRepository'
import { ApiError, httpClient, setTokens } from './httpClient'

/**
 * Реализация `IEmployeeRepository` поверх FastAPI backend.
 *
 * `EmployeeRead` (backend) совпадает по форме с domain `Employee` 1:1 —
 * сотрудники не переводятся на несколько языков, в отличие от
 * Product/Category, поэтому здесь нет отдельного "/full" эндпоинта.
 *
 * `create`/`update` на backend при УСПЕХЕ возвращают `EmployeeRead`
 * напрямую (201/200), а при ОШИБКЕ (например, занятый логин) — HTTP 409 с
 * `{"error": {...}}`, а не мягкий `{ok: false, reason}`. Интерфейс
 * `IEmployeeRepository` ожидает именно мягкий результат — ошибки ловятся
 * здесь и оборачиваются в `{ok: false, reason: err.message}`.
 */
export class ApiEmployeeRepository implements IEmployeeRepository {
  async findAll(): Promise<Employee[]> {
    return httpClient<Employee[]>('/employees')
  }

  async findById(id: string): Promise<Employee | null> {
    try {
      return await httpClient<Employee>(`/employees/${id}`)
    } catch (err) {
      if (isNotFound(err)) return null
      throw err
    }
  }

  async create(
    input: EmployeeCreateInput
  ): Promise<{ ok: boolean; employee?: Employee; reason?: string }> {
    try {
      const employee = await httpClient<Employee>('/employees', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      return { ok: true, employee }
    } catch (err) {
      return { ok: false, reason: errorMessage(err) }
    }
  }

  async update(
    id: string,
    input: EmployeeUpdateInput
  ): Promise<{ ok: boolean; employee?: Employee; reason?: string }> {
    try {
      const employee = await httpClient<Employee>(`/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      })
      return { ok: true, employee }
    } catch (err) {
      return { ok: false, reason: errorMessage(err) }
    }
  }

  async changePassword(id: string, newPassword: string): Promise<void> {
    await httpClient<void>(`/employees/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    })
  }

  async delete(id: string): Promise<void> {
    await httpClient<void>(`/employees/${id}`, { method: 'DELETE' })
  }

  async toggleActive(id: string): Promise<Employee> {
    return httpClient<Employee>(`/employees/${id}/toggle-active`, { method: 'POST' })
  }

  async authenticate(login: string, password: string): Promise<EmployeeAuthResult> {
    try {
      const result = await httpClient<{
        ok: boolean
        user?: { id: string }
        tokens?: { accessToken: string; refreshToken: string }
        requiresTotp?: boolean
        mfaToken?: string
      }>('/auth/login', { method: 'POST', body: JSON.stringify({ login, password }) })

      if (result.requiresTotp) {
        // 2026-08-03: раньше здесь просто отказывали с честным, но
        // бесполезным для пользователя сообщением — теперь mfaToken
        // передаётся дальше, страница входа сама показывает шаг ввода кода.
        return { ok: false, mfaToken: result.mfaToken, reason: 'Требуется код двухфакторной аутентификации' }
      }
      if (!result.tokens || !result.user) {
        return { ok: false, reason: 'Неверный логин или пароль' }
      }
      setTokens(result.tokens.accessToken, result.tokens.refreshToken)
      const employee = await httpClient<Employee>(`/employees/${result.user.id}`)
      return { ok: true, employee }
    } catch (err) {
      return { ok: false, reason: errorMessage(err) }
    }
  }

  async isLoginTaken(login: string, excludeId?: string): Promise<boolean> {
    const params = new URLSearchParams({ login })
    if (excludeId) params.set('exclude_id', excludeId)
    const res = await httpClient<{ taken: boolean }>(`/employees/check-login?${params}`)
    return res.taken
  }

  /** Эндпоинт живёт под /auth/ на backend (auth.py), не /employees/ — это auth-функциональность (см. IEmployeeRepository.ts). */
  async revokeSessions(id: string): Promise<void> {
    await httpClient<void>(`/auth/revoke-sessions/${id}`, { method: 'POST' })
  }
}

function isNotFound(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404
}

function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Неизвестная ошибка'
}
