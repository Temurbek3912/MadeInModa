'use client'
import { useState } from 'react'

interface Props {
  onVerify: (code: string) => Promise<{ ok: boolean; reason?: string }>
  onSuccess: () => void
  onBack: () => void
}

/**
 * 2026-08-03: раньше при включённой 2FA вход просто отказывал с
 * сообщением "не поддерживается в этом интерфейсе", даже если пароль был
 * верным — backend умел проверять код с самого начала (Волна 3), UI для
 * этого шага не существовало вообще ни на одной из двух страниц входа.
 */
export default function TotpChallengeForm({ onVerify, onSuccess, onBack }: Props) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (code.length !== 6) return
    setError('')
    setLoading(true)
    const result = await onVerify(code)
    setLoading(false)
    if (result.ok) {
      onSuccess()
    } else {
      setError(result.reason || 'Неверный код')
      setCode('')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white p-8 space-y-5">
      <div>
        <label className="block text-2xs font-medium tracking-wider uppercase mb-2 text-[#0A0A0A]">
          Код из приложения-аутентификатора
        </label>
        <input
          type="text"
          inputMode="numeric"
          autoFocus
          maxLength={6}
          value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder="123456"
          className="input-field text-center text-xl tracking-[0.5em] font-mono"
          autoComplete="one-time-code"
        />
      </div>

      {error && (
        <p className="text-2xs text-red-600 bg-red-50 px-3 py-2.5 border border-red-200">{error}</p>
      )}

      <button
        type="submit"
        disabled={loading || code.length !== 6}
        className="btn-black w-full py-3.5 disabled:opacity-40"
      >
        {loading ? 'Проверяем...' : 'Подтвердить'}
      </button>

      <button
        type="button"
        onClick={onBack}
        className="w-full text-2xs text-[#767676] hover:text-[#0A0A0A] transition-colors text-center pt-1"
      >
        ← Назад к вводу пароля
      </button>
    </form>
  )
}
