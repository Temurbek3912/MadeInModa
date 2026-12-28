import type { SalesRecord, EntityId } from '@/core/domain'

export interface SalesRecordCreateInput {
  productId: EntityId
  variantId: EntityId
  productNameSnapshot: string
  size: string
  colorName: string
  quantity: number
  unitPrice: number
  storeId: EntityId
  storeNameSnapshot: string
  employeeId: EntityId
  employeeNameSnapshot: string
}

export interface ISalesRecordRepository {
  findAll(): Promise<SalesRecord[]>
  create(input: SalesRecordCreateInput): Promise<SalesRecord>
}
