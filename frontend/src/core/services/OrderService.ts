import type { EntityId, Locale, Order, OrderStatus } from '@/core/domain'
import { getOrderRepository } from '@/core/repositories/RepositoryFactory'
import type { OrderCreateInput } from '@/core/repositories/interfaces'

export const ORDER_STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['ready', 'cancelled'],
  ready: ['delivered'],
  delivered: [],
  cancelled: [],
}

class OrderServiceClass {
  async list(): Promise<Order[]> {
    return getOrderRepository().findAll()
  }

  /** Гостевое отслеживание — см. докстринг IOrderRepository.track(). */
  async track(orderNumber: string, phone: string, locale: Locale): Promise<Order | null> {
    return getOrderRepository().track(orderNumber, phone, locale)
  }

  /** История заказов вошедшего покупателя — см. докстринг IOrderRepository.listForCustomer(). */
  async listForCustomer(): Promise<Order[]> {
    return getOrderRepository().listForCustomer()
  }

  async create(input: OrderCreateInput): Promise<Order> {
    return getOrderRepository().create(input)
  }

  async updateStatus(id: EntityId, status: OrderStatus): Promise<Order> {
    return getOrderRepository().updateStatus(id, status)
  }

  async markAsPaid(id: EntityId): Promise<Order> {
    return getOrderRepository().markAsPaid(id)
  }

  async markAsDispatched(id: EntityId): Promise<Order> {
    return getOrderRepository().markAsDispatched(id)
  }

  getNextPossibleStatuses(current: OrderStatus): OrderStatus[] {
    return ORDER_STATUS_FLOW[current]
  }
}

export const OrderService = new OrderServiceClass()
