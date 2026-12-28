import type { EntityId, Locale, OrderStatus, OrderItem, RoleName, Permission } from '@/core/domain'

export interface CategoryDTO {
  id: EntityId
  slug: string
  name: string
  description?: string
  emoji: string
  colorFrom: string
  colorTo: string
  imageUrl: string | null
  productCount: number
  order: number
  locale: Locale
}

export interface OrderDTO {
  id: EntityId
  orderNumber: string
  customerName: string
  customerPhone: string
  customerEmail?: string
  items: OrderItem[]
  status: OrderStatus
  total: number
  comment?: string
  discountAmount: number
  createdAt: string
}

/** То, что видит UI после успешного логина — НИКОГДА не содержит пароль/хэш. */
export interface UserDTO {
  id: EntityId
  fullName: string
  login: string
  role: RoleName
  permissions: Permission[]
  storeId: EntityId | null
  isOwner: boolean
}
