import type { CartItem, Product, ProductVariant } from '@/core/domain'
import { getProductRepository } from '@/core/repositories/RepositoryFactory'

export interface ResolvedCartLine {
  item: CartItem
  product: Product
  variant: ProductVariant
  lineTotal: number
}

/**
 * Корзина хранит только {productId, variantId, quantity} в UI-состоянии (Zustand).
 * Цена/наличие/фото всегда подтягиваются отсюда — на момент отображения,
 * а не замораживаются, как в OrderItem. Если товар изменили или сняли с продажи,
 * корзина это сразу отражает.
 */
class CartServiceClass {
  async resolve(items: CartItem[]): Promise<ResolvedCartLine[]> {
    const productRepo = getProductRepository()
    // 01.11.2026: запросы шли ПО ОДНОМУ (await в цикле) — N позиций = N последовательных круговых
    // обходов до backend. Теперь параллельно; порядок позиций и пропуск недоступных — как раньше.
    const found = await Promise.all(items.map(item => productRepo.findById(item.productId)))
    const resolved: ResolvedCartLine[] = []

    items.forEach((item, i) => {
      const product = found[i]
      if (!product) return
      const variant = product.variants.find(v => v.id === item.variantId)
      if (!variant) return
      resolved.push({ item, product, variant, lineTotal: variant.price * item.quantity })
    })

    return resolved
  }

  calculateTotal(lines: ResolvedCartLine[]): number {
    return lines.reduce((sum, l) => sum + l.lineTotal, 0)
  }

  calculateCount(items: CartItem[]): number {
    return items.reduce((sum, i) => sum + i.quantity, 0)
  }
}

export const CartService = new CartServiceClass()
