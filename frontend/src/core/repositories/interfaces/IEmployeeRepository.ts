import type { Employee, EntityId, Permission, RoleName } from '@/core/domain'

export interface EmployeeCreateInput {
  fullName: string
  login: string
  password: string          // принимается на вход, но НИКОГДА не возвращается в Employee
  role: RoleName
  storeId?: EntityId | null
  phone?: string
  permissions: Permission[]
}

export type EmployeeUpdateInput = Partial<Omit<EmployeeCreateInput, 'password'>>

export interface EmployeeAuthResult {
  ok: boolean
  employee?: Employee
  reason?: string
  /** См. OwnerAuthResult.mfaToken в IAuthRepository.ts — тот же смысл, для входа сотрудника. */
  mfaToken?: string
}

/**
 * ВАЖНО: интерфейс намеренно не имеет метода "getPassword" или похожего.
 * Проверка пароля происходит ВНУТРИ репозитория (authenticate), и наружу
 * выходит только результат — Employee без какого-либо секрета.
 * Local-реализация (только офлайн-демо, NEXT_PUBLIC_REPO_MODE=local) хранит
 * пароль в localStorage — см. докстринг LocalEmployeeRepository.ts.
 * Api-реализация (используется по умолчанию) отправляет пароль на backend
 * по HTTPS и никогда не получает хэш обратно в ответе.
 */
export interface IEmployeeRepository {
  findAll(): Promise<Employee[]>
  findById(id: EntityId): Promise<Employee | null>
  create(input: EmployeeCreateInput): Promise<{ ok: boolean; employee?: Employee; reason?: string }>
  update(id: EntityId, input: EmployeeUpdateInput): Promise<{ ok: boolean; employee?: Employee; reason?: string }>
  changePassword(id: EntityId, newPassword: string): Promise<void>
  delete(id: EntityId): Promise<void>
  toggleActive(id: EntityId): Promise<Employee>
  authenticate(login: string, password: string): Promise<EmployeeAuthResult>
  isLoginTaken(login: string, excludeId?: EntityId): Promise<boolean>
  /**
   * 2026-08-01: зеркалит POST /auth/revoke-sessions/{id} — принудительный
   * выход сотрудника со всех устройств немедленно (увольнение, подозрение
   * на компрометацию), в отличие от простого ожидания истечения access-токена
   * (до 15 минут). Backend уже это умел, ни один компонент не вызывал.
   */
  revokeSessions(id: EntityId): Promise<void>
}
