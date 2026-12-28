'use client'
import { useMemo, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { useOrders } from '@/hooks/useOrders'
import { useSalesRecords } from '@/hooks/useSalesRecords'
import { SkeletonCards } from './Skeleton'

type Granularity = 'day' | 'week' | 'month' | 'year'

const GRANULARITY_TABS: { key: Granularity; label: string; count: number }[] = [
  { key: 'day',   label: 'Дни',    count: 14 },
  { key: 'week',  label: 'Недели', count: 8 },
  { key: 'month', label: 'Месяцы', count: 12 },
  { key: 'year',  label: 'Годы',   count: 5 },
]

function startOfPeriod(d: Date, g: Granularity): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  if (g === 'day') return x
  if (g === 'week') {
    const diffToMonday = (x.getDay() + 6) % 7 // getDay(): 0=вс..6=сб → неделя с понедельника
    x.setDate(x.getDate() - diffToMonday)
    return x
  }
  if (g === 'month') { x.setDate(1); return x }
  x.setMonth(0, 1) // year
  return x
}

function addPeriods(d: Date, g: Granularity, n: number): Date {
  const x = new Date(d)
  if (g === 'day') x.setDate(x.getDate() + n)
  else if (g === 'week') x.setDate(x.getDate() + n * 7)
  else if (g === 'month') x.setMonth(x.getMonth() + n)
  else x.setFullYear(x.getFullYear() + n)
  return x
}

function periodLabel(start: Date, g: Granularity): string {
  if (g === 'day') return start.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
  if (g === 'week') {
    const end = addPeriods(start, 'week', 1)
    end.setDate(end.getDate() - 1)
    return `${start.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}–${end.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}`
  }
  if (g === 'month') return start.toLocaleDateString('ru-RU', { month: 'short', year: '2-digit' })
  return String(start.getFullYear())
}

interface Txn { date: Date; amount: number; channel: 'online' | 'store' }

/**
 * 30.09.2026: владелец попросил "сравнить доходы и продажи в днях, неделях,
 * месяцах и годах". До этого вся аналитика — один график на 14 дней без
 * выбора периода, и, что важнее, он считал ТОЛЬКО онлайн-заказы с сайта
 * (orders) — офлайн-продажи в магазине (sales_records, то, что сотрудник
 * пробивает кнопкой "Записать продажу" на самой "Главной") в сумму не
 * попадали вообще. Для сети с физическими магазинами это может быть
 * заметной частью реального дохода, которой на графике просто не было
 * видно.
 *
 * Решение не уточнялось у владельца явно (не ответил на вопрос) — выбрал
 * показывать ОБА канала одновременно (стек онлайн+магазин с суммой сверху
 * и разбивкой снизу), а не склеивать их в одну безликую цифру и не
 * заставлять переключаться между двумя отдельными графиками: так видно и
 * общую картину, и откуда реально приходят деньги. Если нужнее отдельные
 * несравниваемые ряды — переделать нетрудно, структура уже это закладывает
 * (channel на каждой транзакции).
 */
export default function RevenueAnalytics() {
  const { data: orders, isLoading: ordersLoading } = useOrders()
  const { data: salesRecords, isLoading: salesLoading } = useSalesRecords()
  const [granularity, setGranularity] = useState<Granularity>('day')
  const isLoading = ordersLoading || salesLoading

  const transactions = useMemo((): Txn[] => {
    const online: Txn[] = (orders ?? [])
      .filter(o => o.status === 'delivered')
      .map(o => ({ date: new Date(o.createdAt), amount: o.total, channel: 'online' as const }))
    const store: Txn[] = (salesRecords ?? [])
      .map(s => ({ date: new Date(s.createdAt), amount: s.quantity * s.unitPrice, channel: 'store' as const }))
    return [...online, ...store]
  }, [orders, salesRecords])

  const tab = GRANULARITY_TABS.find(t => t.key === granularity)!

  const periods = useMemo(() => {
    const now = new Date()
    const currentStart = startOfPeriod(now, granularity)
    const list: { key: string; start: Date; end: Date; label: string; online: number; store: number; total: number; onlineCount: number; storeCount: number }[] = []
    for (let i = tab.count - 1; i >= 0; i--) {
      const start = addPeriods(currentStart, granularity, -i)
      const end = addPeriods(start, granularity, 1)
      list.push({
        key: start.toISOString(), start, end, label: periodLabel(start, granularity),
        online: 0, store: 0, total: 0, onlineCount: 0, storeCount: 0,
      })
    }
    for (const txn of transactions) {
      const bucket = list.find(p => txn.date >= p.start && txn.date < p.end)
      if (!bucket) continue
      if (txn.channel === 'online') { bucket.online += txn.amount; bucket.onlineCount += 1 }
      else { bucket.store += txn.amount; bucket.storeCount += 1 }
      bucket.total += txn.amount
    }
    return list
  }, [transactions, granularity, tab.count])

  // Сравнение текущего периода (может быть ещё неполным — "сегодня",
  // "эта неделя" и т.д., как и раньше в дневном графике) с предыдущим
  // таким же по длине периодом — обобщение существовавшего weekTrend на
  // все четыре гранулярности сразу.
  const comparison = useMemo(() => {
    if (periods.length < 2) return null
    const current = periods[periods.length - 1]
    const previous = periods[periods.length - 2]
    const revenuePct = previous.total > 0 ? Math.round(((current.total - previous.total) / previous.total) * 100) : null
    const currentCount = current.onlineCount + current.storeCount
    const previousCount = previous.onlineCount + previous.storeCount
    const countPct = previousCount > 0 ? Math.round(((currentCount - previousCount) / previousCount) * 100) : null
    return { current, previous, revenuePct, currentCount, previousCount, countPct }
  }, [periods])

  const rangeTotal = useMemo(() => ({
    online: periods.reduce((s, p) => s + p.online, 0),
    store: periods.reduce((s, p) => s + p.store, 0),
    count: periods.reduce((s, p) => s + p.onlineCount + p.storeCount, 0),
  }), [periods])

  if (isLoading) return <SkeletonCards count={1} />

  const periodNoun = { day: 'дню', week: 'неделе', month: 'месяцу', year: 'году' }[granularity]

  return (
    <div className="bg-white border border-[#E8E8E8] rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h3 className="text-base font-semibold text-[#0A0A0A]">Доходы и продажи</h3>
        <div className="flex gap-1 bg-[#F5F5F5] rounded-md p-1">
          {GRANULARITY_TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setGranularity(t.key)}
              className={`text-xs font-medium px-3 py-1.5 rounded transition-colors ${granularity === t.key ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#767676] hover:text-[#0A0A0A]'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {comparison && (comparison.revenuePct !== null || comparison.countPct !== null) && (
        <div className="flex flex-wrap gap-2 mb-4">
          {comparison.revenuePct !== null && (
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${comparison.revenuePct >= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
              Выручка {comparison.revenuePct >= 0 ? '↑' : '↓'} {Math.abs(comparison.revenuePct)}% к прошлому {periodNoun}
            </span>
          )}
          {comparison.countPct !== null && (
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${comparison.countPct >= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
              Продаж {comparison.countPct >= 0 ? '↑' : '↓'} {Math.abs(comparison.countPct)}% к прошлому {periodNoun} ({comparison.previousCount} → {comparison.currentCount})
            </span>
          )}
        </div>
      )}

      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={periods} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#767676' }} axisLine={false} tickLine={false} interval={granularity === 'day' ? 1 : 0} />
          <YAxis tick={{ fontSize: 11, fill: '#767676' }} axisLine={false} tickLine={false} width={45} tickFormatter={(v) => v >= 1000000 ? `${(v / 1000000).toFixed(1)}М` : v >= 1000 ? `${Math.round(v / 1000)}К` : String(v)} />
          <Tooltip
            formatter={(value, name) => [`${Number(value).toLocaleString('ru-RU')} сум`, name === 'online' ? 'Сайт' : 'Магазин']}
            labelStyle={{ color: '#0A0A0A', fontWeight: 500 }}
            contentStyle={{ border: '1px solid #E8E8E8', borderRadius: 8, fontSize: 13 }}
          />
          <Legend
            formatter={(value) => value === 'online' ? 'Сайт' : 'Магазин'}
            wrapperStyle={{ fontSize: 12, color: '#767676' }}
          />
          <Bar dataKey="online" stackId="revenue" fill="#0A0A0A" radius={[0, 0, 0, 0]} />
          <Bar dataKey="store" stackId="revenue" fill="#B8964A" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap gap-x-6 gap-y-1 mt-3 pt-3 border-t border-[#F0F0F0] text-sm">
        <span className="text-[#767676]">За период: <b className="text-[#0A0A0A]">{(rangeTotal.online + rangeTotal.store).toLocaleString('ru-RU')} сум</b></span>
        <span className="text-[#767676]">Сайт: <b className="text-[#0A0A0A]">{rangeTotal.online.toLocaleString('ru-RU')} сум</b></span>
        <span className="text-[#767676]">Магазины: <b className="text-[#0A0A0A]">{rangeTotal.store.toLocaleString('ru-RU')} сум</b></span>
        <span className="text-[#767676]">Продаж: <b className="text-[#0A0A0A]">{rangeTotal.count}</b></span>
      </div>
    </div>
  )
}
