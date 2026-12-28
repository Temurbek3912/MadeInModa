import type { Employee } from '@/core/domain'
import type {
  IEmployeeRepository, EmployeeCreateInput, EmployeeUpdateInput, EmployeeAuthResult,
} from '../interfaces/IEmployeeRepository'
import { readCollection, writeCollection, generateId, nowIso } from './storage/localStorageClient'
import { SEED_EMPLOYEES, SEED_EMPLOYEE_PASSWORDS } from './storage/seedData'

const EMPLOYEES_KEY = 'employees'
const PASSWORDS_KEY = 'employee_credentials'  // отдельный "стол" — намеренно не объединён с Employee

/**
 * Пароли хранятся в открытом виде в отдельном localStorage-ключе — это
 * небезопасно для реальных пользователей (любой, кто открыл DevTools,
 * может прочитать localStorage), но архитектурно изолировано правильно:
 * Employee-объект, который видит весь остальной код, НИКОГДА не содержит
 * password — только этот файл знает про существование PASSWORDS_KEY.
 *
 * Это осознанное свойство офлайн/демо-режима (NEXT_PUBLIC_REPO_MODE=local),
 * не временная заглушка: по умолчанию используется ApiEmployeeRepository
 * (authenticate() — реальный запрос на backend, пароль хэшируется
 * bcrypt/argon2, хэш никогда не уходит на клиент) — см. RepositoryFactory.
 */
function getPasswords(): Record<string, string> {
  return readCollection<Record<string, string>>(PASSWORDS_KEY, [SEED_EMPLOYEE_PASSWORDS])[0] ?? SEED_EMPLOYEE_PASSWORDS
}

function savePasswords(passwords: Record<string, string>): void {
  writeCollection(PASSWORDS_KEY, [passwords])
}

export class LocalEmployeeRepository implements IEmployeeRepository {
  private getAll(): Employee[] {
    return readCollection<Employee>(EMPLOYEES_KEY, SEED_EMPLOYEES)
  }

  private saveAll(employees: Employee[]): void {
    writeCollection(EMPLOYEES_KEY, employees)
  }

  async findAll(): Promise<Employee[]> {
    return this.getAll()
  }

  async findById(id: string): Promise<Employee | null> {
    return this.getAll().find(e => e.id === id) ?? null
  }

  async isLoginTaken(login: string, excludeId?: string): Promise<boolean> {
    return this.getAll().some(e => e.login === login && e.id !== excludeId)
  }

  async create(input: EmployeeCreateInput) {
    if (await this.isLoginTaken(input.login)) {
      return { ok: false, reason: 'Этот логин уже используется другим сотрудником' }
    }
    const employees = this.getAll()
    const now = nowIso()
    const id = generateId('emp')

    const employee: Employee = {
      id, fullName: input.fullName, login: input.login, role: input.role,
      storeId: input.storeId ?? null, phone: input.phone,
      permissions: input.permissions, isActive: true, lastLoginAt: null,
      createdAt: now, updatedAt: now,
    }

    this.saveAll([employee, ...employees])

    const passwords = getPasswords()
    passwords[id] = input.password
    savePasswords(passwords)

    return { ok: true, employee }
  }

  async update(id: string, input: EmployeeUpdateInput) {
    if (input.login && await this.isLoginTaken(input.login, id)) {
      return { ok: false, reason: 'Этот логин уже используется другим сотрудником' }
    }
    const employees = this.getAll()
    const idx = employees.findIndex(e => e.id === id)
    if (idx === -1) return { ok: false, reason: 'Сотрудник не найден' }

    const updated: Employee = { ...employees[idx], ...input, updatedAt: nowIso() }
    employees[idx] = updated
    this.saveAll(employees)
    return { ok: true, employee: updated }
  }

  async changePassword(id: string, newPassword: string): Promise<void> {
    const passwords = getPasswords()
    passwords[id] = newPassword
    savePasswords(passwords)
  }

  async delete(id: string): Promise<void> {
    this.saveAll(this.getAll().filter(e => e.id !== id))
    const passwords = getPasswords()
    delete passwords[id]
    savePasswords(passwords)
  }

  async toggleActive(id: string): Promise<Employee> {
    const employees = this.getAll()
    const idx = employees.findIndex(e => e.id === id)
    if (idx === -1) throw new Error(`Employee ${id} not found`)
    employees[idx] = { ...employees[idx], isActive: !employees[idx].isActive, updatedAt: nowIso() }
    this.saveAll(employees)
    return employees[idx]
  }

  async authenticate(login: string, password: string): Promise<EmployeeAuthResult> {
    const employee = this.getAll().find(e => e.login === login)
    if (!employee) return { ok: false, reason: 'Сотрудник с таким логином не найден' }
    if (!employee.isActive) return { ok: false, reason: 'Доступ заблокирован владельцем' }

    const passwords = getPasswords()
    if (passwords[employee.id] !== password) return { ok: false, reason: 'Неверный пароль' }

    const employees = this.getAll()
    const idx = employees.findIndex(e => e.id === employee.id)
    const updated = { ...employee, lastLoginAt: nowIso() }
    employees[idx] = updated
    this.saveAll(employees)

    return { ok: true, employee: updated }
  }

  /** Офлайн-демо — нет настоящих сессий на backend, которые нужно отзывать. */
  async revokeSessions(): Promise<void> {}
}
