import { getSalesRecordRepository } from '@/core/repositories/RepositoryFactory'
import type { SalesRecordCreateInput } from '@/core/repositories/interfaces'
import { ProductService } from './ProductService'

class SalesRecordServiceClass {
  async list() {
    return getSalesRecordRepository().findAll()
  }

  /**
   * Записывает продажу И списывает остаток у конкретного варианта —
   * в старой версии запись продажи не влияла на остаток, что давало
   * неверную картину наличия товара после реальных продаж в магазине.
   */
  async record(input: SalesRecordCreateInput) {
    const record = await getSalesRecordRepository().create(input)

    const product = await ProductService.listAllForAdmin().then(products => products.find(p => p.id === input.productId))
    const variant = product?.variants.find(v => v.id === input.variantId)
    if (product && variant) {
      await ProductService.adjustVariantStock(product.id, variant.id, variant.stock - input.quantity)
    }

    return record
  }

  totalForToday(records: { unitPrice: number; quantity: number; createdAt: string }[]): number {
    const today = new Date().toDateString()
    return records
      .filter(r => new Date(r.createdAt).toDateString() === today)
      .reduce((sum, r) => sum + r.unitPrice * r.quantity, 0)
  }

  countForToday(records: { createdAt: string }[]): number {
    const today = new Date().toDateString()
    return records.filter(r => new Date(r.createdAt).toDateString() === today).length
  }
}

export const SalesRecordService = new SalesRecordServiceClass()
