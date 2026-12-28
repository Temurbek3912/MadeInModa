'use client'
import { useEffect, useRef } from 'react'
import toast from 'react-hot-toast'
import type { Order } from '@/core/domain'

const LAST_SEEN_KEY = 'moda_admin_last_seen_order_id'

/**
 * 2026-08-05: раньше о новом заказе узнавали, только вручную открыв вкладку
 * "Заказы" и обновив страницу — ни бейджа с живым счётчиком, ни
 * уведомления. `react-hot-toast` был в зависимостях с самого начала, но
 * нигде не подключён (ни разу не импортирован в коде).
 *
 * Специально НЕ WebSocket — polling (см. интервал в src/app/admin/page.tsx)
 * на порядок проще в реализации и достаточно для темпа заказов небольшого
 * магазина; вебсокет-инфраструктура здесь неоправданно дорога.
 */
export function useNewOrderNotifications(orders: Order[] | null | undefined) {
  const isFirstLoad = useRef(true)

  useEffect(() => {
    if (!orders || orders.length === 0) return

    const lastSeenId = typeof window !== 'undefined' ? window.localStorage.getItem(LAST_SEEN_KEY) : null

    if (isFirstLoad.current) {
      // Первое открытие админки в этом браузере — просто запоминаем текущий
      // самый новый заказ, не уведомляем про уже существующие (иначе при
      // каждом заходе будет спам уведомлениями про заказы недельной давности).
      isFirstLoad.current = false
      if (!lastSeenId) {
        window.localStorage.setItem(LAST_SEEN_KEY, orders[0].id)
      }
      return
    }

    if (orders[0].id === lastSeenId) return

    const lastSeenIndex = orders.findIndex(o => o.id === lastSeenId)
    // lastSeenIndex === -1 — заказ мог быть удалён из выборки (маловероятно,
    // но на всякий случай) — тогда уведомляем только про самый свежий,
    // а не пытаемся угадать, сколько их было.
    const newOrders = lastSeenIndex === -1 ? [orders[0]] : orders.slice(0, lastSeenIndex)

    for (const order of [...newOrders].reverse()) {
      toast.success(`Новый заказ ${order.orderNumber} — ${order.total.toLocaleString('ru-RU')} сум`, { duration: 6000 })
    }
    window.localStorage.setItem(LAST_SEEN_KEY, orders[0].id)
  }, [orders])
}
