'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { ROLE_LABELS } from '@/core/domain'
import type { Permission } from '@/core/domain'
import MyAccountModal from './MyAccountModal'
import Logo from '@/components/ui/Logo'

interface NavItem {
  key: string
  label: string
  icon: React.ReactNode
  badge?: number
  permission?: Permission
}

interface Props {
  active: string
  onNavigate: (key: string) => void
  collapsed: boolean
  onToggleCollapse: () => void
  pendingOrders: number
  /** На мобильном — открыто ли выезжающее меню */
  mobileOpen?: boolean
  onCloseMobile?: () => void
}

const icon = (path: React.ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">{path}</svg>
)

export default function AdminSidebar({ active, onNavigate, collapsed, onToggleCollapse, pendingOrders, mobileOpen, onCloseMobile }: Props) {
  const router = useRouter()
  const { user, isOwner, logout, can } = useAuth()
  const displayName = user?.fullName
  const role = user?.role
  const [accountModalOpen, setAccountModalOpen] = useState(false)

  async function handleLogout() {
    await logout()
    router.push('/admin/login')
  }

  // Плоский список вместо вложенных секций — проще ориентироваться,
  // самые частые действия (товары, остатки, заказы) ближе к началу.
  const items: NavItem[] = [
    { key: 'dashboard', label: 'Главная', icon: icon(<><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></>) },
    { key: 'products', label: 'Товары и остатки', icon: icon(<><path d="M20.59 13.41 11 3.83A2 2 0 009.59 3.24L3 9.83a2 2 0 000 2.83l9.59 9.59a2 2 0 002.82 0l6.59-6.59a2 2 0 000-2.83z"/><circle cx="8.5" cy="8.5" r="1.5"/></>), permission: 'products.view' },
    { key: 'discounts', label: 'Акции', icon: icon(<><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/></>), permission: 'products.manage' },
    { key: 'orders', label: 'Заказы', icon: icon(<><path d="M6 2 3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 01-8 0"/></>), badge: pendingOrders, permission: 'orders.view' },
    { key: 'sales', label: 'Продажи в магазине', icon: icon(<><path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></>), permission: 'sales.record' },
    { key: 'categories', label: 'Категории', icon: icon(<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></>), permission: 'categories.manage' },
    { key: 'employees', label: 'Сотрудники', icon: icon(<><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></>), permission: 'employees.view' },
    { key: 'customers', label: 'Покупатели', icon: icon(<><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></>), permission: 'analytics.view' },
    { key: 'stores', label: 'Магазины', icon: icon(<><path d="M3 9l1-5h16l1 5"/><path d="M3 9v11h18V9"/><path d="M9 21V14h6v7"/></>), permission: 'stores.manage' },
    { key: 'history', label: 'История изменений', icon: icon(<><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="10"/></>) },
    { key: 'settings', label: 'Настройки', icon: icon(<><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33h0a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51h0a1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82v0a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"/></>), permission: 'settings.manage' },
  ]

  function isVisible(item: NavItem): boolean {
    if (isOwner) return true
    if (!item.permission) return true
    return can(item.permission)
  }

  const visibleItems = items.filter(isVisible)

  function handleNavigate(key: string) {
    onNavigate(key)
    onCloseMobile?.()
  }

  const content = (
    <>
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between flex-shrink-0">
        {!collapsed && (
          <div>
            {/* 06.11.2026: настоящий логотип; панель всегда тёмная → вариант для тёмной подложки */}
            <Logo variant="wordmark" background="dark" className="w-[132px]" />
            <div className="text-xs tracking-widest text-[#B8964A] mt-1.5 font-medium">ПАНЕЛЬ УПРАВЛЕНИЯ</div>
          </div>
        )}
        <button onClick={onToggleCollapse} className="hidden lg:block text-white/40 hover:text-white transition-colors p-1 ml-auto" aria-label="Свернуть меню">
          {icon(<><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></>)}
        </button>
        {onCloseMobile && (
          <button onClick={onCloseMobile} className="lg:hidden text-white/60 hover:text-white p-1">
            {icon(<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>)}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        {visibleItems.map(item => (
          <button
            key={item.key}
            onClick={() => handleNavigate(item.key)}
            title={collapsed ? item.label : undefined}
            className={`w-full flex items-center gap-4 px-5 py-3.5 text-base font-medium transition-all duration-150 relative
              ${active === item.key ? 'bg-white/10 text-white' : 'text-white/55 hover:text-white/95 hover:bg-white/5'}`}
          >
            {active === item.key && <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#B8964A]" />}
            <span className="flex-shrink-0 w-6 flex items-center justify-center">{item.icon}</span>
            {!collapsed && <span className="truncate text-left">{item.label}</span>}
            {!collapsed && item.badge !== undefined && item.badge > 0 && (
              <span className="ml-auto bg-[#C4647A] text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0">
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="border-t border-white/10 flex-shrink-0">
        <button
          onClick={() => setAccountModalOpen(true)}
          title="Мой аккаунт — смена пароля, активные сессии"
          className={`w-full px-5 py-4 flex items-center gap-3 hover:bg-white/5 transition-colors ${collapsed ? 'justify-center' : ''}`}
        >
          <div className="w-10 h-10 bg-[#B8964A] flex items-center justify-center text-sm font-bold text-white flex-shrink-0 rounded-full">
            {displayName?.charAt(0) || '?'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 text-left">
              <p className="text-sm font-medium text-white truncate">{displayName}</p>
              <p className="text-xs text-white/40">{role ? ROLE_LABELS[role] : ''}</p>
            </div>
          )}
        </button>
        <button
          onClick={handleLogout}
          className={`w-full flex items-center gap-4 px-5 py-3.5 text-base text-white/50 hover:text-white hover:bg-white/5 transition-all ${collapsed ? 'justify-center' : ''}`}
        >
          {icon(<><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>)}
          {!collapsed && <span>Выйти</span>}
        </button>
      </div>
    </>
  )

  return (
    <>
      {/* Десктоп — постоянный сайдбар */}
      <aside className={`hidden lg:flex bg-[#0A0A0A] text-white flex-col transition-all duration-300 ${collapsed ? 'w-20' : 'w-64'} flex-shrink-0 h-screen sticky top-0`}>
        {content}
      </aside>

      {/* Мобильный — выезжающее меню с тёмной подложкой */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/50" onClick={onCloseMobile} />
          <aside className="relative bg-[#0A0A0A] text-white flex flex-col w-72 h-full">
            {content}
          </aside>
        </div>
      )}

      {accountModalOpen && <MyAccountModal onClose={() => setAccountModalOpen(false)} />}
    </>
  )
}
