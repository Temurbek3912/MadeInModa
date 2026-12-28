import type { SalesRecord } from '@/core/domain'
import type {
  ISalesRecordRepository,
  SalesRecordCreateInput,
} from '@/core/repositories/interfaces/ISalesRecordRepository'
import { httpClient } from './httpClient'

export class ApiSalesRecordRepository implements ISalesRecordRepository {
  async findAll(): Promise<SalesRecord[]> {
    return httpClient<SalesRecord[]>('/sales-records')
  }

  async create(input: SalesRecordCreateInput): Promise<SalesRecord> {
    return httpClient<SalesRecord>('/sales-records', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  }
}
