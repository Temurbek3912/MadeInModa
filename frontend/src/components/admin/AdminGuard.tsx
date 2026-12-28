'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { peekSessionExpired, clearSessionExpired } from '@/lib/sessionEvents'

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isAuthenticated } = useAuth()
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    // Небольшая задержка нужна, чтобы zustand-persist успел восстановить
    // сессию из localStorage перед тем, как мы решим редиректить или нет.
    const timer = setTimeout(() => {
      if (!isAuthenticated) {
        // 23.10.2026: `setChecked(false)` — если сессия потеряна ПОСЛЕ того,
        // как админка уже открылась (токены умерли, см. httpClient.ts), её
        // содержимое надо убрать сразу: иначе его опросы (новые заказы и
        // т.п.) продолжили бы сыпать 403, пока идёт редирект.
        setChecked(false)
        // Отправляем на ту форму входа, которой человек и пользовался —
        // владельца на вход сотрудников (без золотой полосы) не гоним.
        router.replace(peekSessionExpired() === 'owner' ? '/admin/owner-login' : '/admin/login')
      } else {
        clearSessionExpired()
        setChecked(true)
      }
    }, 50)
    return () => clearTimeout(timer)
  }, [isAuthenticated, router])

  if (!checked) {
    return (
      <div className="min-h-screen bg-[#F7F7F7] flex items-center justify-center">
        <div className="text-2xs text-[#767676] tracking-widest uppercase">Загрузка...</div>
      </div>
    )
  }

  return <>{children}</>
}
