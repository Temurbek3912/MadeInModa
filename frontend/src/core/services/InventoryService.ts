import type { ProductVariant, VariantAvailability } from '@/core/domain'

/**
 * Чистые функции пересчёта статуса наличия по остатку.
 * Используется и при создании товара (ProductService → repository),
 * и при ручном редактировании остатка в админке.
 */
class InventoryServiceClass {
  computeAvailability(stock: number): VariantAvailability {
    if (stock === 0) return 'out_of_stock'
    if (stock <= 3) return 'low_stock'
    return 'in_stock'
  }

  isVariantPurchasable(variant: ProductVariant): boolean {
    return variant.isActive && variant.stock > 0
  }

  totalStockAcrossVariants(variants: ProductVariant[]): number {
    return variants.filter(v => v.isActive).reduce((sum, v) => sum + v.stock, 0)
  }
}

export const InventoryService = new InventoryServiceClass()
