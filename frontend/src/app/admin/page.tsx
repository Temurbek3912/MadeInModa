'use client'
import { useState, useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import AdminGuard      from '@/components/admin/AdminGuard'
import AdminSidebar    from '@/components/admin/AdminSidebar'
import AdminTopbar     from '@/components/admin/AdminTopbar'
import AdminForbiddenBanner from '@/components/admin/AdminForbiddenBanner'
import DashboardView   from '@/components/admin/DashboardView'
import ProductsView    from '@/components/admin/ProductsView'
import DiscountsView   from '@/components/admin/DiscountsView'
import CategoriesView  from '@/components/admin/CategoriesView'
import StoresView      from '@/components/admin/StoresView'
import OrdersView      from '@/components/admin/OrdersView'
import EmployeesView   from '@/components/admin/EmployeesView'
import SalesView       from '@/components/admin/SalesView'
import SettingsView    from '@/components/admin/SettingsView'
import ChangeHistoryView from '@/components/admin/ChangeHistoryView'
import { useOrders } from '@/hooks/useOrders'
import { useNewOrderNotifications } from '@/hooks/useNewOrderNotifications'

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  dashboard:  { title: 'Главная',   subtitle: 'Обзор продаж и активности' },
  products:   { title: 'Товары и остатки', subtitle: 'Создание товаров, фото, размеры, цвета, остатки' },
  discounts:  { title: 'Акции', subtitle: 'Скидки на срок — цена сама меняется и возвращается обратно' },
  categories: { title: 'Категории', subtitle: 'Добавление и удаление категорий каталога' },
  orders:     { title: 'Заказы',    subtitle: 'Заказы с сайта' },
  sales:      { title: 'Продажи в магазине', subtitle: 'Журнал продаж в магазинах' },
  customers:  { title: 'Покупатели', subtitle: 'База клиентов' },
  history:    { title: 'История изменений', subtitle: 'Журнал действий (хранится 90 дней)' },
  stores:     { title: 'Магазины', subtitle: 'Управление точками продаж' },
  employees:  { title: 'Сотрудники', subtitle: 'Управление доступом команды' },
  settings:   { title: 'Настройки', subtitle: 'Модули, языки, общие параметры' },
}

// 2026-08-05: раньше о новом заказе узнавали, только вручную обновив
// вкладку "Заказы" — ни живого счётчика, ни уведомления. Polling, а не
// WebSocket — на порядок проще, достаточно для темпа заказов небольшого
// магазина (см. докстринг useNewOrderNotifications.ts).
const ORDERS_POLL_INTERVAL_MS = 20_000

function AdminContent() {
  const [active, setActive] = useState('dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const { data: orders, refetch: refetchOrders } = useOrders()
  const pendingOrders = orders?.filter(o => o.status === 'pending').length ?? 0
  const meta = PAGE_META[active] || PAGE_META.dashboard

  useNewOrderNotifications(orders)

  useEffect(() => {
    const interval = setInterval(() => { refetchOrders() }, ORDERS_POLL_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [refetchOrders])

  return (
    <div className="min-h-screen bg-[#F7F7F7] flex font-sans text-[#0A0A0A]">
      <Toaster position="top-right" />
      <AdminSidebar
        active={active}
        onNavigate={setActive}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        pendingOrders={pendingOrders}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="flex-1 min-w-0">
        <AdminTopbar title={meta.title} subtitle={meta.subtitle} onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <div className="p-4 sm:p-6 lg:p-8">
          <AdminForbiddenBanner />
          {active === 'dashboard'  && <DashboardView onNavigate={setActive} />}
          {active === 'products'   && <ProductsView />}
          {active === 'discounts'  && <DiscountsView />}
          {active === 'categories' && <CategoriesView />}
          {active === 'orders'     && <OrdersView />}
          {active === 'sales'      && <SalesView />}
          {active === 'employees'  && <EmployeesView />}
          {active === 'history'    && <ChangeHistoryView />}
          {active === 'settings'   && <SettingsView />}

          {active === 'customers' && (
            <div className="bg-white border border-[#E8E8E8] p-12 text-center">
              <p className="font-serif text-2xl font-normal text-[#767676] mb-2">База покупателей</p>
              <p className="text-xs text-[#767676]">Появится после первых регистраций на сайте</p>
            </div>
          )}

          {active === 'stores' && <StoresView />}
        </div>
      </main>
    </div>
  )
}

export default function AdminPage() {
  return (
    <AdminGuard>
      <AdminContent />
    </AdminGuard>
  )
}
