import type { BaseEntity, EntityId } from './shared/primitives'

export type RoleName = 'owner' | 'administrator' | 'manager' | 'seller'

export type Permission =
  | 'products.view'
  | 'products.manage'
  | 'categories.manage'
  | 'orders.view'
  | 'orders.manage'
  | 'sales.record'
  | 'employees.view'
  | 'employees.manage'
  | 'news.manage'
  | 'settings.manage'
  | 'analytics.view'
  | 'stores.manage'  // 23.09.2026: CRUD магазинов из админки

export interface Role {
  name: RoleName
  permissions: Permission[]
}

export const ROLE_DEFAULT_PERMISSIONS: Record<Exclude<RoleName, 'owner'>, Permission[]> = {
  administrator: [
    'products.view', 'products.manage', 'categories.manage', 'stores.manage',
    'orders.view', 'orders.manage', 'sales.record',
    'employees.view', 'news.manage', 'analytics.view',
  ],
  manager: ['products.view', 'products.manage', 'orders.view', 'sales.record', 'analytics.view'],
  seller: ['products.view', 'sales.record'],
}

export const ROLE_LABELS: Record<RoleName, string> = {
  owner: 'Владелец',
  administrator: 'Администратор',
  manager: 'Менеджер',
  seller: 'Продавец',
}

export const ROLE_DESCRIPTIONS: Record<RoleName, string> = {
  owner: 'Полный доступ ко всем функциям системы',
  administrator: 'Управление товарами, заказами и сотрудниками',
  manager: 'Управление товарами и продажами своего магазина',
  seller: 'Запись офлайн-продаж',
}

export const ALL_PERMISSIONS: { key: Permission; label: string; group: string }[] = [
  { key: 'products.view',     label: 'Просмотр товаров',                    group: 'Каталог' },
  { key: 'products.manage',   label: 'Создание и редактирование товаров',   group: 'Каталог' },
  { key: 'categories.manage', label: 'Управление категориями',              group: 'Каталог' },
  { key: 'orders.view',       label: 'Просмотр заказов',                   group: 'Продажи' },
  { key: 'orders.manage',     label: 'Изменение статусов заказов',         group: 'Продажи' },
  { key: 'sales.record',      label: 'Запись офлайн-продаж',               group: 'Продажи' },
  { key: 'analytics.view',    label: 'Просмотр аналитики',                 group: 'Продажи' },
  { key: 'employees.view',    label: 'Просмотр списка сотрудников',        group: 'Управление' },
  { key: 'employees.manage',  label: 'Создание и управление сотрудниками', group: 'Управление' },
  { key: 'news.manage',       label: 'Управление новостями',               group: 'Контент' },
  { key: 'settings.manage',   label: 'Изменение настроек системы',         group: 'Управление' },
  { key: 'stores.manage',     label: 'Управление магазинами (адреса, часы, добавление/удаление)', group: 'Управление' },
]

/**
 * Сотрудник — данные, видимые UI после успешного логина.
 *
 * ВАЖНО: здесь нет полей password / passwordHash.
 * В текущей (pre-backend) реализации репозиторий хранит пароль отдельно,
 * вне Employee-объекта, и никогда не возвращает его в DTO, который видят
 * компоненты. После подключения FastAPI это требование выполняется сервером:
 * /api/employees никогда не отдаёт password_hash в JSON-ответе.
 */
export interface Employee extends BaseEntity {
  fullName: string
  login: string
  role: RoleName
  storeId: EntityId | null   // null = доступ ко всем магазинам
  phone?: string
  permissions: Permission[]  // переопределяет ROLE_DEFAULT_PERMISSIONS при необходимости (повышение/понижение прав)
  isActive: boolean
  lastLoginAt: string | null
}

export function hasPermission(employee: Employee, permission: Permission): boolean {
  return employee.permissions.includes(permission)
}
