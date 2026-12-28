'use client'
import { useState, useMemo } from 'react'
import { useOrders, useUpdateOrderStatus, useMarkOrderPaid, useMarkOrderDispatched } from '@/hooks/useOrders'
import { useAuth } from '@/hooks/useAuth'
import { downloadCsv } from '@/lib/csv'
import { SkeletonRows } from './Skeleton'
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '@/core/domain'
import type { Order, OrderStatus } from '@/core/domain'

function exportOrdersToCsv(orders: Order[]) {
  const headers = ['Номер заказа', 'Дата', 'Клиент', 'Телефон', 'Статус', 'Оплата', 'Сумма', 'Скидка', 'Промокод', 'Город', 'Улица', 'Дом', 'Кв./офис', 'Ориентир', 'Комментарий']
  const rows = orders.map(o => [
    o.orderNumber,
    new Date(o.createdAt).toLocaleString('ru-RU'),
    o.customerName,
    o.customerPhone,
    ORDER_STATUS_LABELS[o.status],
    PAYMENT_STATUS_LABELS[o.paymentStatus],
    o.total,
    o.discountAmount,
    o.couponCode ?? '',
    o.deliveryCity ?? '',
    o.deliveryStreet ?? '',
    o.deliveryBuilding ?? '',
    o.deliveryApartment ?? '',
    o.deliveryLandmark ?? '',
    o.comment ?? '',
  ])
  downloadCsv(`заказы_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows)
}

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending:    'bg-amber-100 text-amber-700',
  confirmed:  'bg-blue-100 text-blue-700',
  processing: 'bg-purple-100 text-purple-700',
  ready:      'bg-cyan-100 text-cyan-700',
  delivered:  'bg-green-100 text-green-700',
  cancelled:  'bg-gray-200 text-gray-500',
}

export default function OrdersView() {
  const { data: orders, isLoading, refetch } = useOrders()
  const { updateStatus, getNextPossibleStatuses } = useUpdateOrderStatus()
  const { markAsPaid, isSubmitting: isMarkingPaid } = useMarkOrderPaid()
  const { markAsDispatched, isSubmitting: isMarkingDispatched } = useMarkOrderDispatched()
  // 2026-08-01: обе кнопки ниже (смена статуса, отметка оплаты) требуют
  // orders.manage на backend (см. require_permission в orders.py) — роль
  // "менеджер" его не имеет по умолчанию (только orders.view). Без этой
  // проверки такой пользователь видел бы кнопки, которые всегда заканчиваются
  // 403 при нажатии. Тот же приём (`can()`), что уже используется в
  // AdminSidebar.tsx для пунктов меню.
  const { can } = useAuth()
  const canManageOrders = can('orders.manage')

  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  // 2026-08-04: раньше фильтра по датам не было вообще — при небольшом
  // потоке заказов не мешало, при росте объёма (найти заказы "за эту
  // неделю"/"за прошлый месяц" для сверки) стало бы неудобно.
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo,   setDateTo]   = useState('')
  const [detail, setDetail] = useState<Order | null>(null)

  const filtered = useMemo(() => {
    if (!orders) return []
    return orders.filter(o => {
      if (statusFilter && o.status !== statusFilter) return false
      if (search && !o.customerName.toLowerCase().includes(search.toLowerCase()) && !o.orderNumber.includes(search)) return false
      const orderDate = o.createdAt.slice(0, 10)
      if (dateFrom && orderDate < dateFrom) return false
      if (dateTo && orderDate > dateTo) return false
      return true
    })
  }, [orders, statusFilter, search, dateFrom, dateTo])

  async function handleUpdateStatus(orderId: string, status: OrderStatus) {
    const updated = await updateStatus(orderId, status)
    if (detail?.id === orderId) setDetail(updated)
    refetch()
  }

  async function handleMarkPaid(orderId: string) {
    const updated = await markAsPaid(orderId)
    if (detail?.id === orderId) setDetail(updated)
    refetch()
  }

  /** 2026-08-11, Telegram-интеграция: см. докстринг IOrderRepository.markAsDispatched. */
  async function handleMarkDispatched(orderId: string) {
    const updated = await markAsDispatched(orderId)
    if (detail?.id === orderId) setDetail(updated)
    refetch()
  }

  // 2026-08-28: было 4 из 6 реальных статусов (см. OrderStatus в
  // domain/enums.py) — "ready" и "cancelled" существовали как реальные
  // статусы заказов, но не имели своей вкладки, попадая только в общий
  // счётчик "Все". Плюс названия вкладок дублировали свой собственный
  // текст вместо ORDER_STATUS_LABELS — тот же список, что уже используется
  // и в CSV-экспорте, и в бейджике статуса заказа (см. STATUS_COLORS/
  // ORDER_STATUS_LABELS ниже/выше) — один источник правды на все места,
  // где отображается название статуса.
  const counts: Record<'' | OrderStatus, number> = {
    '': orders?.length ?? 0,
    pending: orders?.filter(o => o.status === 'pending').length ?? 0,
    confirmed: orders?.filter(o => o.status === 'confirmed').length ?? 0,
    processing: orders?.filter(o => o.status === 'processing').length ?? 0,
    ready: orders?.filter(o => o.status === 'ready').length ?? 0,
    delivered: orders?.filter(o => o.status === 'delivered').length ?? 0,
    cancelled: orders?.filter(o => o.status === 'cancelled').length ?? 0,
  }
  const TABS: { key: '' | OrderStatus; label: string }[] = [
    { key: '', label: 'Все' },
    { key: 'pending', label: ORDER_STATUS_LABELS.pending },
    { key: 'confirmed', label: ORDER_STATUS_LABELS.confirmed },
    { key: 'processing', label: ORDER_STATUS_LABELS.processing },
    { key: 'ready', label: ORDER_STATUS_LABELS.ready },
    { key: 'delivered', label: ORDER_STATUS_LABELS.delivered },
    { key: 'cancelled', label: ORDER_STATUS_LABELS.cancelled },
  ]

  return (
    <div className="space-y-4">

      <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
              statusFilter === tab.key ? 'bg-[#0A0A0A] text-white' : 'bg-white border-2 border-[#E8E8E8] text-[#767676] hover:border-[#0A0A0A]'
            }`}
          >
            {tab.label} ({counts[tab.key]})
          </button>
        ))}
      </div>

      <div className="relative">
        <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#999]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
        </svg>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Поиск по номеру или клиенту..."
          className="w-full pl-11 pr-4 py-3 text-base border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors bg-white"
        />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-2xs text-[#767676] mb-1">С даты</label>
          <input
            type="date"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            className="text-sm px-3 py-2 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors bg-white"
          />
        </div>
        <div>
          <label className="block text-2xs text-[#767676] mb-1">По дату</label>
          <input
            type="date"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            className="text-sm px-3 py-2 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors bg-white"
          />
        </div>
        {(dateFrom || dateTo) && (
          <button onClick={() => { setDateFrom(''); setDateTo('') }} className="text-2xs text-[#767676] hover:text-[#0A0A0A] transition-colors pb-2.5">
            Сбросить даты
          </button>
        )}
        <button
          onClick={() => exportOrdersToCsv(filtered)}
          disabled={filtered.length === 0}
          className="ml-auto text-sm font-medium border-2 border-[#E8E8E8] rounded-lg px-4 py-2 hover:border-[#0A0A0A] transition-colors disabled:opacity-40 flex items-center gap-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Экспорт в CSV ({filtered.length})
        </button>
      </div>

      {isLoading ? (
        <SkeletonRows count={6} />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E8E8E8] rounded-lg p-16 text-center">
          <p className="text-base text-[#767676]">Заказы не найдены</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map(order => (
            <button
              key={order.id}
              onClick={() => setDetail(order)}
              className="w-full bg-white border border-[#E8E8E8] rounded-lg p-4 flex items-center gap-4 hover:border-[#0A0A0A] transition-colors text-left"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-semibold text-[#0A0A0A]">{order.orderNumber}</span>
                  <span className="text-sm text-[#767676]">{order.customerName}</span>
                </div>
                <p className="text-sm text-[#767676] truncate">
                  {order.items[0]?.productNameSnapshot}{order.items.length > 1 ? ` +${order.items.length - 1}` : ''}
                </p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-base font-semibold text-[#0A0A0A] mb-1">{order.total.toLocaleString('ru-RU')} сум</p>
                <div className="flex items-center gap-1.5 justify-end">
                  {order.paymentStatus === 'unpaid' && (
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-100 text-red-700">Не оплачен</span>
                  )}
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[order.status]}`}>
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-[100] flex justify-end" onClick={() => setDetail(null)}>
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative bg-white w-full sm:max-w-md h-full overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-[#E8E8E8] px-5 sm:px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#0A0A0A]">Заказ {detail.orderNumber}</h2>
              <button onClick={() => setDetail(null)} className="w-9 h-9 flex items-center justify-center text-[#767676] hover:text-[#0A0A0A]">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              <div>
                <p className="text-sm text-[#767676] mb-2">Текущий статус</p>
                <span className={`inline-block text-sm font-medium px-3 py-1.5 rounded-full ${STATUS_COLORS[detail.status]}`}>
                  {ORDER_STATUS_LABELS[detail.status]}
                </span>
              </div>

              {canManageOrders && getNextPossibleStatuses(detail.status).length > 0 && (
                <div>
                  <p className="text-sm text-[#767676] mb-2.5">Изменить статус</p>
                  <div className="flex flex-wrap gap-2">
                    {getNextPossibleStatuses(detail.status).map(s => (
                      <button
                        key={s}
                        onClick={() => handleUpdateStatus(detail.id, s)}
                        className={`text-sm font-medium px-4 py-2.5 rounded-lg border-2 transition-colors ${
                          s === 'cancelled' ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-[#E8E8E8] hover:border-[#0A0A0A]'
                        }`}
                      >
                        → {ORDER_STATUS_LABELS[s]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-[#E8E8E8] pt-5">
                <p className="text-sm text-[#767676] mb-2">Оплата (наложенный платёж)</p>
                <div className="flex items-center gap-3">
                  <span className={`inline-block text-sm font-medium px-3 py-1.5 rounded-full ${
                    detail.paymentStatus === 'paid' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {PAYMENT_STATUS_LABELS[detail.paymentStatus]}
                  </span>
                  {canManageOrders && detail.paymentStatus === 'unpaid' && (
                    <button
                      onClick={() => handleMarkPaid(detail.id)}
                      disabled={isMarkingPaid}
                      className="text-sm font-medium px-4 py-2 rounded-lg border-2 border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors disabled:opacity-50"
                    >
                      Отметить как оплачено
                    </button>
                  )}
                </div>
              </div>

              {/* 2026-08-11, Telegram-интеграция: см. докстринг
                  IOrderRepository.markAsDispatched — передача во внешнюю
                  службу доставки фиксируется вручную, узнать статус
                  доставки неоткуда, кроме как спросить. Независимо от
                  статуса заказа/оплаты выше (тот же принцип: наложенный
                  платёж и статус заказа — тоже независимые измерения). */}
              <div className="border-t border-[#E8E8E8] pt-5">
                <p className="text-sm text-[#767676] mb-2">Доставка</p>
                {detail.dispatchedAt ? (
                  <span className="inline-block text-sm font-medium px-3 py-1.5 rounded-full bg-green-100 text-green-700">
                    Отправлен {new Date(detail.dispatchedAt).toLocaleString('ru-RU')}
                  </span>
                ) : canManageOrders ? (
                  <button
                    onClick={() => handleMarkDispatched(detail.id)}
                    disabled={isMarkingDispatched}
                    className="text-sm font-medium px-4 py-2 rounded-lg border-2 border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors disabled:opacity-50"
                    title="Клиенту с подключённым Telegram уйдёт уведомление"
                  >
                    Отметить отправленным
                  </button>
                ) : (
                  <span className="text-sm text-[#767676]">Ещё не отправлен</span>
                )}
              </div>

              <div className="border-t border-[#E8E8E8] pt-5">
                <p className="text-sm text-[#767676] mb-2">Клиент</p>
                <p className="text-base font-medium text-[#0A0A0A]">{detail.customerName}</p>
                <a href={`tel:${detail.customerPhone}`} className="text-base text-[#767676] hover:text-[#0A0A0A] transition-colors">{detail.customerPhone}</a>
              </div>

              {/* 2026-08-05: раньше адреса здесь не было вообще — только в
                  комментарии, если покупатель сам его туда написал.
                  Заказы, оформленные до этой возможности, не имеют этих
                  полей — показываем блок только если хоть одно заполнено. */}
              {(detail.deliveryCity || detail.deliveryStreet) && (
                <div className="border-t border-[#E8E8E8] pt-5">
                  <p className="text-sm text-[#767676] mb-2">Адрес доставки</p>
                  <p className="text-base text-[#0A0A0A]">
                    {[detail.deliveryCity, detail.deliveryStreet && `ул. ${detail.deliveryStreet}`, detail.deliveryBuilding && `д. ${detail.deliveryBuilding}`, detail.deliveryApartment && `кв./оф. ${detail.deliveryApartment}`]
                      .filter(Boolean).join(', ')}
                  </p>
                  {detail.deliveryLandmark && (
                    <p className="text-sm text-[#767676] mt-1">Ориентир: {detail.deliveryLandmark}</p>
                  )}
                </div>
              )}

              <div className="border-t border-[#E8E8E8] pt-5">
                <p className="text-sm text-[#767676] mb-3">Товары</p>
                <div className="space-y-3">
                  {detail.items.map((item, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <div>
                        <p className="font-medium text-[#0A0A0A]">{item.productNameSnapshot}</p>
                        <p className="text-[#767676]">Размер: {item.size} · {item.colorName} · ×{item.quantity}</p>
                      </div>
                      <span className="font-semibold flex-shrink-0">{(item.unitPrice * item.quantity).toLocaleString('ru-RU')}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#E8E8E8]">
                  <span className="text-sm font-medium">Итого</span>
                  <span className="text-lg font-bold">{detail.total.toLocaleString('ru-RU')} сум</span>
                </div>
              </div>

              {detail.comment && (
                <div className="border-t border-[#E8E8E8] pt-5">
                  <p className="text-sm text-[#767676] mb-2">Комментарий клиента</p>
                  <p className="text-sm bg-[#F7F7F7] rounded-lg p-3">{detail.comment}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
