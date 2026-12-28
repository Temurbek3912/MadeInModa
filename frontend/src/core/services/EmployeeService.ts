import type { Employee, EntityId, Permission, RoleName } from '@/core/domain'
import { ROLE_DEFAULT_PERMISSIONS } from '@/core/domain'
import { getEmployeeRepository } from '@/core/repositories/RepositoryFactory'
import type { EmployeeCreateInput, EmployeeUpdateInput } from '@/core/repositories/interfaces'

class EmployeeServiceClass {
  async list(): Promise<Employee[]> {
    return getEmployeeRepository().findAll()
  }

  defaultPermissionsFor(role: Exclude<RoleName, 'owner'>): Permission[] {
    return ROLE_DEFAULT_PERMISSIONS[role]
  }

  async create(input: EmployeeCreateInput) {
    return getEmployeeRepository().create(input)
  }

  async update(id: EntityId, input: EmployeeUpdateInput) {
    return getEmployeeRepository().update(id, input)
  }

  async changePassword(id: EntityId, newPassword: string): Promise<void> {
    return getEmployeeRepository().changePassword(id, newPassword)
  }

  async revokeSessions(id: EntityId): Promise<void> {
    return getEmployeeRepository().revokeSessions(id)
  }

  async remove(id: EntityId): Promise<void> {
    return getEmployeeRepository().delete(id)
  }

  async toggleActive(id: EntityId): Promise<Employee> {
    return getEmployeeRepository().toggleActive(id)
  }

  async isLoginTaken(login: string, excludeId?: EntityId): Promise<boolean> {
    return getEmployeeRepository().isLoginTaken(login, excludeId)
  }
}

export const EmployeeService = new EmployeeServiceClass()
