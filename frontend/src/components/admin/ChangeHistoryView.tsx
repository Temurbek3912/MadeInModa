'use client'
import { useActivityLog } from '@/hooks/useActivityLog'
import type { ActivityEntityType, ActivityAction } from '@/core/domain'

const TYPE_LABELS: Record<ActivityEntityType, string> = {
  product: 'Товар',
  variant: 'Вариант товара',
  category: 'Категория',
  employee: 'Сотрудник',
  order: 'Заказ',
  coupon: 'Купон',
  site_theme: 'Оформление сайта',
  store: 'Магазин',  // 23.09.2026
}

const TYPE_COLORS: Record<ActivityEntityType, string> = {
  product: 'bg-gray-100 text-gray-600',
  variant: 'bg-amber-100 text-amber-700',
  category: 'bg-blue-100 text-blue-700',
  employee: 'bg-purple-100 text-purple-700',
  order: 'bg-green-100 text-green-700',
  coupon: 'bg-rose-100 text-rose-700',
  site_theme: 'bg-sky-100 text-sky-700',
  store: 'bg-teal-100 text-teal-700',  // 23.09.2026
}

const ACTION_LABELS: Record<ActivityAction, string> = {
  create: 'Создание',
  update: 'Изменение',
  delete: 'Удаление',
  status_change: 'Смена статуса',
}

export default function ChangeHistoryView() {
  const { data: logs, isLoading } = useActivityLog(100)

  return (
    <div className="space-y-4">

      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3.5">
        <p className="text-sm text-amber-800">
          История изменений хранится <strong>90 дней</strong> и автоматически удаляется после истечения срока.
        </p>
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-lg">
        <div className="px-5 py-4 border-b border-[#E8E8E8]">
          <h3 className="text-base font-semibold text-[#0A0A0A]">Журнал изменений</h3>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-base text-[#767676]">Загрузка...</div>
        ) : !logs || logs.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base text-[#767676] mb-1">Изменений пока нет</p>
            <p className="text-sm text-[#767676]">Действия сотрудников с товарами, категориями и заказами появятся здесь</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E8E8E8]">
            {logs.map(entry => (
              <div key={entry.id} className="px-5 py-4">
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${TYPE_COLORS[entry.entityType]}`}>{TYPE_LABELS[entry.entityType]}</span>
                  <span className="text-sm text-[#767676]">{ACTION_LABELS[entry.action]}</span>
                  <span className="text-sm font-medium text-[#0A0A0A]">{entry.entityLabel}</span>
                </div>
                {(entry.oldValue || entry.newValue) && (
                  <p className="text-sm mb-2">
                    <span className="text-[#767676] line-through">{entry.oldValue ?? '—'}</span>
                    {' → '}
                    <span className="font-medium text-[#0A0A0A]">{entry.newValue ?? '—'}</span>
                  </p>
                )}
                <p className="text-sm text-[#999]">
                  {entry.employeeName} ·{' '}
                  {new Date(entry.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
