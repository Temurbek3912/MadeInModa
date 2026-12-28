import type { EntityId } from './shared/primitives'

/**
 * Позиция в корзине. Хранит только идентификаторы и количество —
 * актуальные цена/наличие подтягиваются из Product/ProductVariant
 * на момент отображения, а не замораживаются здесь (в отличие от OrderItem,
 * где снимок цены НУЖЕН для истории заказа).
 */
export interface CartItem {
  id: EntityId               // уникальный id строки корзины (productId+variantId)
  productId: EntityId
  variantId: EntityId
  quantity: number
  addedAt: string
}
