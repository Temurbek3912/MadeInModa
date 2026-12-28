import type { ActivityLog } from '@/core/domain'
import type { IActivityLogRepository, ActivityLogCreateInput } from '../interfaces/IActivityLogRepository'
import { readCollection, writeCollection, generateId, nowIso } from './storage/localStorageClient'

const KEY = 'activity_logs'

export class LocalActivityLogRepository implements IActivityLogRepository {
  private getAll(): ActivityLog[] {
    return readCollection<ActivityLog>(KEY, [])
  }

  private saveAll(logs: ActivityLog[]): void {
    writeCollection(KEY, logs)
  }

  async findRecent(limit = 50): Promise<ActivityLog[]> {
    return [...this.getAll()]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit)
  }

  async record(input: ActivityLogCreateInput): Promise<ActivityLog> {
    const now = nowIso()
    const log: ActivityLog = { id: generateId('log'), ...input, createdAt: now, updatedAt: now }
    this.saveAll([log, ...this.getAll()])
    return log
  }

  async purgeOlderThan(days: number): Promise<number> {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
    const logs = this.getAll()
    const kept = logs.filter(l => new Date(l.createdAt).getTime() >= cutoff)
    this.saveAll(kept)
    return logs.length - kept.length
  }
}
