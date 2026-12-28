import type { SalesRecord } from '@/core/domain'
import type { ISalesRecordRepository, SalesRecordCreateInput } from '../interfaces/ISalesRecordRepository'
import { readCollection, writeCollection, generateId, nowIso } from './storage/localStorageClient'

const KEY = 'sales_records'

export class LocalSalesRecordRepository implements ISalesRecordRepository {
  private getAll(): SalesRecord[] {
    return readCollection<SalesRecord>(KEY, [])
  }

  private saveAll(records: SalesRecord[]): void {
    writeCollection(KEY, records)
  }

  async findAll(): Promise<SalesRecord[]> {
    return [...this.getAll()].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  async create(input: SalesRecordCreateInput): Promise<SalesRecord> {
    const now = nowIso()
    const record: SalesRecord = { id: generateId('sale'), ...input, createdAt: now, updatedAt: now }
    this.saveAll([record, ...this.getAll()])
    return record
  }
}
