'use client'
import { useMemo, useState } from 'react'
import { useOrders } from '@/hooks/useOrders'
import { useSalesRecords } from '@/hooks/useSalesRecords'
import { useAdminProducts } from '@/hooks/useProducts'
import { useStores } from '@/hooks/useStores'
import { useEmployees } from '@/hooks/useEmployees'
import { ORDER_STATUS_LABELS, getTotalStock, DEFAULT_LOCALE } from '@/core/domain'
import type { OrderStatus } from '@/core/domain'
import ProductFormModal from './ProductFormModal'
import RevenueAnalytics from './RevenueAnalytics'
import { SkeletonCards } from './Skeleton'

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending:    'bg-amber-50 text-amber-700',
  confirmed:  'bg-blue-50 text-blue-700',
  processing: 'bg-purple-50 text-purple-700',
  ready:      'bg-cyan-50 text-cyan-700',
  delivered:  'bg-green-50 text-green-700',
  cancelled:  'bg-gray-100 text-gray-500',
}

interface Props {
  onNavigate: (key: string) => void
}

export default function DashboardView({ onNavigate }: Props) {
  const { data: orders, isLoading: ordersLoading } = useOrders()
  const { data: salesRecords } = useSalesRecords()
  const { data: products, isLoading: productsLoading, refetch: refetchProducts } = useAdminProducts()
  const { data: stores } = useStores(DEFAULT_LOCALE)
  const { data: employees } = useEmployees()
  const isLoading = ordersLoading || productsLoading
  const [newProductOpen, setNewProductOpen] = useState(false)

  const stats = useMemo(() => {
    const delivered = orders?.filter(o => o.status === 'delivered') ?? []
    // 30.09.2026: раньше здесь считались только онлайн-заказы — офлайн-
    // продажи в магазине (sales_records) в эту сумму не попадали, а в
    // новом RevenueAnalytics ниже (блок "Доходы и продажи") оба канала
    // уже сложены вместе. Если оставить тут старое, более узкое число —
    // на одном экране будут два разных "Выручка" с разными суммами без
    // объяснения, почему они не совпадают. Привёл к одному определению.
    const onlineRevenue = delivered.reduce((sum, o) => sum + o.total, 0)
    const storeRevenue = (salesRecords ?? []).reduce((sum, s) => sum + s.quantity * s.unitPrice, 0)
    return {
      revenue: onlineRevenue + storeRevenue,
      ordersCount: orders?.length ?? 0,
      activeProducts: products?.filter(p => p.status === 'active').length ?? 0,
      lowStockProducts: products?.filter(p => p.status === 'active' && getTotalStock(p) <= 3).length ?? 0,
      activeEmployees: employees?.filter(e => e.isActive).length ?? 0,
    }
  }, [orders, salesRecords, products, employees])

  const recentOrders = (orders ?? []).slice(0, 5)

  /**
   * 2026-08-04: раньше дашборд показывал только статичные суммарные цифры —
   * ни одного графика, ни намёка, растёт бизнес или падает.
   * 30.09.2026: сам график (14 дней, только выручка сайта, без выбора
   * периода) переехал в RevenueAnalytics ниже — там же теперь выбор
   * день/неделя/месяц/год, сравнение с прошлым периодом и офлайн-продажи
   * в магазине, а не только заказы с сайта. dailyTrend/weekTrend здесь
   * больше не нужны — не дублирую расчёт в двух местах.
   */

  return (
    <div className="space-y-6">

      {/* Большие кнопки быстрых действий — самые частые задачи в один клик */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          onClick={() => setNewProductOpen(true)}
          className="flex items-center gap-4 bg-[#0A0A0A] text-white rounded-lg p-5 hover:opacity-90 transition-opacity text-left"
        >
          <span className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </span>
          <div>
            <p className="text-base font-semibold">Добавить товар</p>
            <p className="text-sm text-white/60">Фото, цена, размеры</p>
          </div>
        </button>

        <button
          onClick={() => onNavigate('products')}
          className="flex items-center gap-4 bg-white border-2 border-[#E8E8E8] rounded-lg p-5 hover:border-[#0A0A0A] transition-colors text-left"
        >
          <span className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#B8964A" strokeWidth="2"><path d="M3 3h18v18H3z"/><path d="M3 9h18M9 21V9"/></svg>
          </span>
          <div>
            <p className="text-base font-semibold text-[#0A0A0A]">Изменить остатки</p>
            <p className="text-sm text-[#767676]">Списать или добавить товар</p>
          </div>
        </button>

        <button
          onClick={() => onNavigate('sales')}
          className="flex items-center gap-4 bg-white border-2 border-[#E8E8E8] rounded-lg p-5 hover:border-[#0A0A0A] transition-colors text-left"
        >
          <span className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center flex-shrink-0">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2E7D32" strokeWidth="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>
          </span>
          <div>
            <p className="text-base font-semibold text-[#0A0A0A]">Записать продажу</p>
            <p className="text-sm text-[#767676]">Продажа прямо в магазине</p>
          </div>
        </button>
      </div>

      {/* Большие, понятные карточки статистики */}
      {isLoading ? (
        <SkeletonCards count={4} />
      ) : (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Выручка (сайт + магазины)', value: stats.revenue.toLocaleString('ru-RU'), unit: 'сум' },
          { label: 'Всего заказов', value: stats.ordersCount.toString(), unit: 'заказов' },
          { label: 'Товаров на сайте', value: stats.activeProducts.toString(), unit: 'товаров' },
          { label: 'Сотрудников работает', value: stats.activeEmployees.toString(), unit: 'человек' },
        ].map(stat => (
          <div key={stat.label} className="bg-white border border-[#E8E8E8] rounded-lg p-5">
            <p className="text-sm text-[#767676] mb-2">{stat.label}</p>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-bold text-[#0A0A0A]">{stat.value}</p>
              <span className="text-sm text-[#767676]">{stat.unit}</span>
            </div>
          </div>
        ))}
      </div>
      )}

      {!isLoading && <RevenueAnalytics />}

      {stats.lowStockProducts > 0 && (
        <button
          onClick={() => onNavigate('products')}
          className="w-full bg-amber-50 border-2 border-amber-200 rounded-lg px-5 py-4 flex items-center justify-between hover:bg-amber-100 transition-colors text-left"
        >
          <p className="text-base text-amber-800 font-medium">
            ⚠️ {stats.lowStockProducts} {stats.lowStockProducts === 1 ? 'товар заканчивается' : 'товара заканчиваются'} на складе
          </p>
          <span className="text-sm text-amber-800 underline underline-offset-2 flex-shrink-0">Посмотреть →</span>
        </button>
      )}

      <div className="grid lg:grid-cols-3 gap-5">

        <div className="lg:col-span-2 bg-white border border-[#E8E8E8] rounded-lg">
          <div className="px-5 py-4 border-b border-[#E8E8E8] flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#0A0A0A]">Последние заказы</h3>
            <button onClick={() => onNavigate('orders')} className="text-sm text-[#767676] hover:text-[#0A0A0A] transition-colors">
              Все заказы →
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-base text-[#767676]">Заказов пока нет</p>
              <p className="text-sm text-[#767676] mt-1">Они появятся здесь, когда покупатели оформят первый заказ на сайте</p>
            </div>
          ) : (
            <div className="divide-y divide-[#E8E8E8]">
              {recentOrders.map(order => (
                <button
                  key={order.id}
                  onClick={() => onNavigate('orders')}
                  className="w-full px-5 py-4 flex items-center gap-4 hover:bg-[#FAFAFA] transition-colors text-left"
                >
                  <span className="text-sm text-[#767676] w-16 flex-shrink-0">{order.orderNumber}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{order.customerName}</p>
                    <p className="text-sm text-[#767676] truncate">
                      {order.items[0]?.productNameSnapshot}{order.items.length > 1 ? ` +${order.items.length - 1}` : ''}
                    </p>
                  </div>
                  <span className="text-sm font-semibold w-24 text-right flex-shrink-0">{order.total.toLocaleString('ru-RU')}</span>
                  <span className={`text-xs font-medium px-2.5 py-1.5 rounded-full w-28 text-center flex-shrink-0 ${STATUS_COLORS[order.status]}`}>
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E8E8E8] rounded-lg p-5">
          <h3 className="text-base font-semibold text-[#0A0A0A] mb-4">Статус магазинов</h3>
          <div className="space-y-4">
            {stores?.map(store => (
              <div key={store.id} className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 mt-1.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{store.name}</p>
                  <p className="text-sm text-[#767676] mt-0.5">Открыт · {store.hours}</p>
                </div>
              </div>
            ))}
          </div>
          <button onClick={() => onNavigate('stores')} className="w-full mt-4 text-sm text-[#767676] border border-[#E8E8E8] rounded-md py-2.5 hover:border-[#0A0A0A] hover:text-[#0A0A0A] transition-colors">
            Управление магазинами
          </button>
        </div>
      </div>

      {newProductOpen && (
        <ProductFormModal
          product={null}
          onClose={() => setNewProductOpen(false)}
          onSaved={() => { setNewProductOpen(false); refetchProducts() }}
        />
      )}
    </div>
  )
}
