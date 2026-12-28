import { getActivityLogRepository } from '@/core/repositories/RepositoryFactory'
import type { ActivityLogCreateInput } from '@/core/repositories/interfaces'

const RETENTION_DAYS = 90

class ActivityLogServiceClass {
  async recent(limit = 50) {
    // Автоочистка при каждом обращении — простая стратегия без cron-задачи,
    // достаточная для текущего объёма. После backend это станет scheduled job.
    await getActivityLogRepository().purgeOlderThan(RETENTION_DAYS)
    return getActivityLogRepository().findRecent(limit)
  }

  async record(input: ActivityLogCreateInput) {
    return getActivityLogRepository().record(input)
  }
}

export const ActivityLogService = new ActivityLogServiceClass()
