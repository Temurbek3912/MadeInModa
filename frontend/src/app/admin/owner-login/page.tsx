'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/hooks/useAuth'
import { peekSessionExpired } from '@/lib/sessionEvents'
import TotpChallengeForm from '@/components/admin/TotpChallengeForm'
import Logo from '@/components/ui/Logo'

export default function OwnerLoginPage() {
  const router = useRouter()
  const { loginAsOwner, verifyTotp } = useAuth()

  // 23.10.2026: объяснить, ПОЧЕМУ выкинуло на вход (сессия истекла/сброшена),
  // а не оставлять человека гадать — раньше вместо этого админка молча
  // сыпала 403 (см. httpClient.ts, SESSION_EXPIRED_EVENT). Читаем в эффекте
  // (не в useState-инициализаторе), чтобы серверный рендер не разошёлся с
  // клиентским.
  const [expired, setExpired] = useState(false)
  useEffect(() => setExpired(peekSessionExpired() !== null), [])

  const [form, setForm] = useState({ login: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [mfaToken, setMfaToken] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const result = await loginAsOwner(form.login.trim(), form.password)
    setLoading(false)
    if (result.ok) {
      router.push('/admin')
    } else if (result.mfaToken) {
      setMfaToken(result.mfaToken)
    } else {
      setError('Неверный логин или пароль владельца')
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">

        <div className="text-center mb-10">
          {/* 06.11.2026: настоящий логотип на тёмной странице входа */}
          <Logo variant="lockup" background="dark" className="w-[210px] mx-auto mb-3" />
          <p className="text-2xs text-[#B8964A] tracking-[0.3em] uppercase">Вход для владельца</p>
        </div>

        {mfaToken ? (
          <TotpChallengeForm
            onVerify={(code) => verifyTotp(mfaToken, code)}
            onSuccess={() => router.push('/admin')}
            onBack={() => setMfaToken(null)}
          />
        ) : (
        <form onSubmit={handleSubmit} className="bg-white p-8 space-y-5 border-t-2 border-[#B8964A]">
          <div>
            <label className="block text-2xs font-medium tracking-wider uppercase mb-2 text-[#0A0A0A]">Логин владельца</label>
            <input
              type="text"
              autoFocus
              value={form.login}
              onChange={e => setForm(p => ({ ...p, login: e.target.value }))}
              placeholder="owner"
              className="input-field"
              autoComplete="username"
            />
          </div>
          <div>
            <label className="block text-2xs font-medium tracking-wider uppercase mb-2 text-[#0A0A0A]">Пароль владельца</label>
            <input
              type="password"
              value={form.password}
              onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
              placeholder="••••••••"
              className="input-field"
              autoComplete="current-password"
            />
          </div>

          {expired && !error && (
            <p role="status" className="text-2xs text-[#5A4A1E] bg-[#FBF5E6] px-3 py-2.5 border border-[#E6D5A8]">
              Сессия истекла — войдите заново.
            </p>
          )}

          {error && (
            <p className="text-2xs text-red-600 bg-red-50 px-3 py-2.5 border border-red-200">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading || !form.login || !form.password}
            className="btn-black w-full py-3.5 disabled:opacity-40"
          >
            {loading ? 'Проверяем...' : 'Войти как владелец'}
          </button>

          <p className="text-2xs text-[#767676] text-center pt-2">
            Полный доступ ко всем разделам и настройкам системы.
          </p>
        </form>
        )}

        <div className="text-center mt-6">
          <Link href="/admin/login" className="text-2xs text-white/40 hover:text-white/70 transition-colors underline underline-offset-2">
            Я сотрудник → вход для сотрудников
          </Link>
        </div>
      </div>
    </div>
  )
}
