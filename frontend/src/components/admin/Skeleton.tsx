/** Простой прямоугольник-заглушка с пульсацией — базовый строительный блок для skeleton-состояний. */
export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-[#EDEDED] rounded ${className}`} />
}

/**
 * 2026-08-04: у OrdersView/DashboardView/EmployeesView/SalesView не было
 * вообще никакого состояния загрузки — на момент, пока данные ещё не
 * пришли, `orders`/`employees` были `undefined`, и код вида
 * `orders?.filter(...)` превращался в пустой массив → на долю секунды
 * (или дольше, на медленном соединении) показывалось "Заказы не найдены",
 * хотя на самом деле они просто ещё грузились.
 */
export function SkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white border border-[#E8E8E8] rounded-lg p-4 flex items-center gap-4">
          <SkeletonBlock className="w-14 h-14 flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <SkeletonBlock className="h-4 w-1/3" />
            <SkeletonBlock className="h-3 w-1/2" />
          </div>
          <SkeletonBlock className="h-8 w-20 flex-shrink-0" />
        </div>
      ))}
    </div>
  )
}

export function SkeletonCards({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white border border-[#E8E8E8] rounded-lg p-5 space-y-3">
          <SkeletonBlock className="h-3 w-1/2" />
          <SkeletonBlock className="h-7 w-2/3" />
        </div>
      ))}
    </div>
  )
}
