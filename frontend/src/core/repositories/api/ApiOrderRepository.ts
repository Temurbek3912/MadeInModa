import type { Order, OrderStatus, Locale } from '@/core/domain'
import type { IOrderRepository, OrderCreateInput } from '@/core/repositories/interfaces/IOrderRepository'
import { ApiError, httpClient } from './httpClient'
import { getCustomerAccessToken, customerHttpClient } from './customerHttpClient'

export class ApiOrderRepository implements IOrderRepository {
  async findAll(): Promise<Order[]> {
    return httpClient<Order[]>('/orders')
  }

  async findById(id: string): Promise<Order | null> {
    try {
      return await httpClient<Order>(`/orders/${id}`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null
      throw err
    }
  }

  async track(orderNumber: string, phone: string, locale: Locale): Promise<Order | null> {
    const params = new URLSearchParams({ order_number: orderNumber, phone, locale })
    try {
      return await httpClient<Order>(`/orders/track?${params.toString()}`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null
      throw err
    }
  }

  /** Требует customer-токен (customerHttpClient, не httpClient) — см. докстринг listForCustomer в интерфейсе. */
  async listForCustomer(): Promise<Order[]> {
    return customerHttpClient<Order[]>('/orders/my')
  }

  async create(input: OrderCreateInput): Promise<Order> {
    // 2026-07: если покупатель вошёл через Google, его токен живёт в
    // ОТДЕЛЬНОМ хранилище (customerHttpClient.ts, не httpClient.ts) —
    // backend определяет customer_id заказа именно по этому заголовку
    // (см. OptionalCurrentCustomerDep), поэтому его нужно подставить явно,
    // иначе httpClient молча возьмёт токен сотрудника (если есть) или
    // ничего, и заказ уйдёт как гостевой даже у вошедшего покупателя.
    const customerToken = getCustomerAccessToken()
    return httpClient<Order>('/orders?locale=ru', {
      method: 'POST',
      body: JSON.stringify(input),
      headers: customerToken ? { Authorization: `Bearer ${customerToken}` } : undefined,
    })
  }

  async updateStatus(id: string, status: OrderStatus): Promise<Order> {
    return httpClient<Order>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
  }

  async markAsPaid(id: string): Promise<Order> {
    return httpClient<Order>(`/orders/${id}/mark-paid`, { method: 'PATCH' })
  }

  async markAsDispatched(id: string): Promise<Order> {
    return httpClient<Order>(`/orders/${id}/mark-dispatched`, { method: 'PATCH' })
  }
}
