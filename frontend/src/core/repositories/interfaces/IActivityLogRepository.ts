import type { ActivityLog } from '@/core/domain'

export type ActivityLogCreateInput = Omit<ActivityLog, 'id' | 'createdAt' | 'updatedAt'>

export interface IActivityLogRepository {
  findRecent(limit?: number): Promise<ActivityLog[]>
  record(input: ActivityLogCreateInput): Promise<ActivityLog>
  /** Удаляет записи старше N дней — соответствует требованию "хранить 90 дней". */
  purgeOlderThan(days: number): Promise<number>
}
