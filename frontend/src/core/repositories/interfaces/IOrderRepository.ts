import type { Order, OrderStatus, EntityId, Locale } from '@/core/domain'

export interface OrderCreateInput {
  customerName: string
  customerPhone: string
  customerEmail?: string
  items: Order['items']
  comment?: string
  /**
   * 2026-08-05: раньше адрес доставки нигде структурированно не собирался —
   * только свободный текст в comment, менеджер уточнял адрес по телефону
   * уже ПОСЛЕ оформления заказа. См. миграцию bbbb946e5559 на backend.
   */
  deliveryCity?: string
  deliveryStreet?: string
  deliveryBuilding?: string
  deliveryApartment?: string
  deliveryLandmark?: string
  couponCode?: string
}

export interface IOrderRepository {
  findAll(): Promise<Order[]>
  findById(id: EntityId): Promise<Order | null>
  /**
   * Гостевое отслеживание заказа — зеркалит публичный `GET /orders/track`
   * (в отличие от findById/findAll выше, которые требуют прав персонала).
   * Требует совпадения И номера заказа, И телефона — несовпадение любой
   * части трактуется одинаково как "не найдено" (см. докстринг
   * OrderService.track на backend), поэтому здесь тоже просто null,
   * без отдельной причины отказа.
   */
  track(orderNumber: string, phone: string, locale: Locale): Promise<Order | null>
  /**
   * 2026-07: реальная история заказов для ВОШЕДШЕГО покупателя (см.
   * GET /orders/my на backend) — в отличие от track() выше, не требует
   * ручного ввода номера/телефона, потому что личность уже подтверждена
   * customer-токеном. Только заказы, созданные уже вошедшим — см.
   * докстринг OrderService.list_for_customer на backend.
   */
  listForCustomer(): Promise<Order[]>
  create(input: OrderCreateInput): Promise<Order>
  updateStatus(id: EntityId, status: OrderStatus): Promise<Order>
  /**
   * 2026-08-01: зеркалит PATCH /orders/{id}/mark-paid — единственный способ
   * зафиксировать факт оплаты наложенным платежом (backend это уже умел,
   * но ни один UI-компонент этот метод не вызывал).
   */
  markAsPaid(id: EntityId): Promise<Order>
  /**
   * 2026-08-11, Telegram-интеграция: зеркалит PATCH /orders/{id}/mark-dispatched
   * — сотрудник фиксирует передачу заказа во внешнюю службу доставки (без
   * API-интеграции, узнать статус неоткуда, кроме как спросить). Если у
   * заказа есть покупатель с подключённым Telegram — backend сам шлёт ему
   * одно уведомление, здесь для этого ничего дополнительно делать не нужно.
   */
  markAsDispatched(id: EntityId): Promise<Order>
}
