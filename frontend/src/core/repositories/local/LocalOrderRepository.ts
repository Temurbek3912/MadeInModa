import type { Order, OrderStatus } from '@/core/domain'
import { calculateOrderTotal } from '@/core/domain'
import type { IOrderRepository, OrderCreateInput } from '../interfaces/IOrderRepository'
import { readCollection, writeCollection, generateId, nowIso } from './storage/localStorageClient'

const KEY = 'orders'

export class LocalOrderRepository implements IOrderRepository {
  private getAll(): Order[] {
    return readCollection<Order>(KEY, [])
  }

  private saveAll(orders: Order[]): void {
    writeCollection(KEY, orders)
  }

  async findAll(): Promise<Order[]> {
    return [...this.getAll()].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  async findById(id: string): Promise<Order | null> {
    return this.getAll().find(o => o.id === id) ?? null
  }

  /**
   * Зеркалит OrderService.track() на backend: точное совпадение И номера,
   * И телефона (без нормализации — ровно как на backend), несовпадение
   * телефона — та же ошибка "не найдено", что и несуществующий номер.
   */
  async track(orderNumber: string, phone: string): Promise<Order | null> {
    const order = this.getAll().find(o => o.orderNumber === orderNumber)
    if (!order || order.customerPhone !== phone) return null
    return order
  }

  /** Офлайн-демо не имеет настоящего входа через Google (см. isLocalMode()) — пустой список, а не притворство. */
  async listForCustomer(): Promise<Order[]> {
    return []
  }

  async create(input: OrderCreateInput): Promise<Order> {
    const orders = this.getAll()
    const now = nowIso()
    const orderNumber = `#${1000 + orders.length + 1}`

    const order: Order = {
      id: generateId('order'),
      orderNumber,
      customerId: null,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail,
      items: input.items,
      status: 'pending',
      paymentMethod: 'cash_on_delivery',
      paymentStatus: 'unpaid',
      total: calculateOrderTotal(input.items),
      comment: input.comment,
      deliveryCity: input.deliveryCity,
      deliveryStreet: input.deliveryStreet,
      deliveryBuilding: input.deliveryBuilding,
      deliveryApartment: input.deliveryApartment,
      deliveryLandmark: input.deliveryLandmark,
      couponCode: input.couponCode,
      discountAmount: 0,
      createdAt: now,
      updatedAt: now,
    }

    this.saveAll([order, ...orders])
    return order
  }

  async updateStatus(id: string, status: OrderStatus): Promise<Order> {
    const orders = this.getAll()
    const idx = orders.findIndex(o => o.id === id)
    if (idx === -1) throw new Error(`Order ${id} not found`)
    orders[idx] = { ...orders[idx], status, updatedAt: nowIso() }
    this.saveAll(orders)
    return orders[idx]
  }

  async markAsPaid(id: string): Promise<Order> {
    const orders = this.getAll()
    const idx = orders.findIndex(o => o.id === id)
    if (idx === -1) throw new Error(`Order ${id} not found`)
    orders[idx] = { ...orders[idx], paymentStatus: 'paid', updatedAt: nowIso() }
    this.saveAll(orders)
    return orders[idx]
  }

  /**
   * 2026-08-11, Telegram-интеграция: см. докстринг IOrderRepository.markAsDispatched.
   * 29.08.2026: изначально пропущен здесь (реализован только в
   * ApiOrderRepository) — интерфейс требовал метод, а Local-реализация его
   * не давала, из-за чего `tsc`/`next build` падал структурной проверкой
   * типов прямо в RepositoryFactory.ts на строке `return orderRepository`
   * (TS2345/TS2739 — LocalOrderRepository не удовлетворял IOrderRepository).
   * Демо-режим не умеет слать реальные Telegram-уведомления (нет backend) —
   * здесь только меняется dispatchedAt, без побочных эффектов, тем же
   * принципом, что и markAsPaid выше.
   */
  async markAsDispatched(id: string): Promise<Order> {
    const orders = this.getAll()
    const idx = orders.findIndex(o => o.id === id)
    if (idx === -1) throw new Error(`Order ${id} not found`)
    orders[idx] = { ...orders[idx], dispatchedAt: nowIso(), updatedAt: nowIso() }
    this.saveAll(orders)
    return orders[idx]
  }
}
