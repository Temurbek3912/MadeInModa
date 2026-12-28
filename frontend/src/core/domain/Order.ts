import type { BaseEntity, EntityId } from './shared/primitives'

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'ready'
  | 'delivered'
  | 'cancelled'

/**
 * 2026-08-01: backend уже возвращает paymentStatus/paymentMethod в каждом
 * заказе (см. OrderDTO, payment_status/payment_method) — единственный
 * поддерживаемый способ оплаты сейчас, наложенный платёж, фиксируется
 * сотрудником вручную (получил деньги от курьера/на кассе). Эти поля
 * раньше не были объявлены здесь вовсе, поэтому вся эта информация от
 * backend приходила, но нигде не читалась и не показывалась.
 */
export type PaymentStatus = 'unpaid' | 'paid'
export type PaymentMethod = 'cash_on_delivery'

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Не оплачен',
  paid: 'Оплачен',
}

export interface OrderItem {
  id: EntityId
  productId: EntityId
  variantId: EntityId
  productNameSnapshot: string   // снимок названия на момент заказа (на случай переименования товара)
  size: string
  colorName: string
  quantity: number
  unitPrice: number             // цена варианта на момент заказа
}

export interface Order extends BaseEntity {
  orderNumber: string           // человекочитаемый номер, напр. "#1042"
  customerId: EntityId | null   // null для гостевого заказа
  customerName: string
  customerPhone: string
  customerEmail?: string
  items: OrderItem[]
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  total: number
  comment?: string
  /** 2026-08-05: см. IOrderRepository.ts, OrderCreateInput — та же история. */
  deliveryCity?: string
  deliveryStreet?: string
  deliveryBuilding?: string
  deliveryApartment?: string
  deliveryLandmark?: string
  couponCode?: string
  discountAmount: number
  /**
   * 2026-08-11, Telegram-интеграция: см. IOrderRepository.markAsDispatched.
   * Независимое от `status`/`paymentStatus` измерение — тот же принцип.
   * undefined у заказов, оформленных до этой фичи (backend отдаёт null,
   * приведено к optional для единообразия с остальными полями этого файла).
   */
  dispatchedAt?: string
}

export function calculateOrderTotal(items: OrderItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Ожидает',
  confirmed: 'Подтверждён',
  processing: 'В работе',
  ready: 'Готов к выдаче',
  delivered: 'Доставлен',
  cancelled: 'Отменён',
}
