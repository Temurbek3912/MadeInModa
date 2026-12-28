import type { ActivityLog } from '@/core/domain'
import type {
  IActivityLogRepository,
  ActivityLogCreateInput,
} from '@/core/repositories/interfaces/IActivityLogRepository'
import { httpClient } from './httpClient'

export class ApiActivityLogRepository implements IActivityLogRepository {
  async findRecent(limit = 50): Promise<ActivityLog[]> {
    return httpClient<ActivityLog[]>(`/activity-log?limit=${limit}`)
  }

  async record(): Promise<ActivityLog> {
    // Backend пишет журнал изменений АВТОМАТИЧЕСКИ на сервере как побочный
    // эффект самих admin-мутаций (создание/изменение товара, смена статуса
    // заказа и т.п. — см. ActivityLogService.record_change() в вызывающих
    // сервисах), а не по отдельному вызову с фронта. Ручной вызов этого
    // метода с фронта был нужен для localStorage-версии (фронт сам вёл
    // журнал); при работе через API он был бы дублирующей записью.
    throw new Error(
      'record() не нужен при работе через API — backend логирует изменения ' +
        'автоматически как часть admin-мутаций'
    )
  }

  async purgeOlderThan(): Promise<number> {
    // Политика хранения (90 дней) на backend пока не реализована как
    // отдельная задача очистки — честно возвращаем 0, а не имитируем успех.
    return 0
  }
}
