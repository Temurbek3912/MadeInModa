'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { useAuth } from '@/hooks/useAuth'

type ViewState = 'loading' | 'disabled' | 'enabled' | 'setup' | 'disabling'

/**
 * 2026-08-03: backend умел 2FA целиком (setup/confirm/disable/status) —
 * ни один компонент не вызывал ни один из этих четырёх эндпоинтов, для
 * владельца/сотрудников включить её можно было только напрямую в БД.
 *
 * QR генерируется здесь, в браузере, библиотекой `qrcode` — секрет уходит
 * ТОЛЬКО на backend (в момент /auth/2fa/setup) и в это изображение;
 * никакой сторонний сервис для рендера QR не используется (иначе секрет
 * утёк бы третьей стороне).
 */
export default function TotpSection() {
  const { getTotpStatus, setupTotp, confirmTotp, disableTotp } = useAuth()
  const [view, setView] = useState<ViewState>('loading')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getTotpStatus()
      .then(s => setView(s.enabled ? 'enabled' : 'disabled'))
      .catch(() => setView('disabled'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleStartSetup() {
    setBusy(true)
    setError('')
    try {
      const result = await setupTotp()
      setSecret(result.secret)
      setQrDataUrl(await QRCode.toDataURL(result.provisioningUri, { margin: 1, width: 200 }))
      setView('setup')
    } catch {
      setError('Не удалось начать подключение — попробуйте ещё раз')
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirm() {
    if (code.length !== 6) return
    setBusy(true)
    setError('')
    const result = await confirmTotp(code)
    setBusy(false)
    if (result.ok) {
      setView('enabled')
      setCode('')
    } else {
      setError(result.reason || 'Неверный код')
    }
  }

  async function handleDisable() {
    if (!password) return
    setBusy(true)
    setError('')
    const result = await disableTotp(password)
    setBusy(false)
    if (result.ok) {
      setView('disabled')
      setPassword('')
    } else {
      setError(result.reason || 'Не удалось отключить')
    }
  }

  if (view === 'loading') {
    return <p className="text-sm text-[#767676]">Загрузка…</p>
  }

  return (
    <div>
      <h3 className="text-base font-semibold text-[#0A0A0A] mb-2">Двухфакторная аутентификация</h3>

      {view === 'disabled' && (
        <>
          <p className="text-sm text-[#767676] mb-3">
            Дополнительный код из приложения-аутентификатора (Google Authenticator, Authy и т.п.) при каждом входе.
          </p>
          <button
            onClick={handleStartSetup}
            disabled={busy}
            className="w-full text-sm font-medium border-2 border-[#E8E8E8] rounded-lg px-4 py-2.5 hover:border-[#0A0A0A] transition-colors disabled:opacity-40"
          >
            {busy ? 'Подготовка…' : 'Включить'}
          </button>
        </>
      )}

      {view === 'setup' && (
        <div className="space-y-3">
          <p className="text-sm text-[#767676]">
            Отсканируйте QR приложением-аутентификатором, затем введите код, который оно покажет.
          </p>
          {qrDataUrl && (
            /* eslint-disable-next-line @next/next/no-img-element -- data: URL, next/image тут не нужен и не умеет */
            <img src={qrDataUrl} alt="QR-код для 2FA" className="mx-auto border border-[#E8E8E8] rounded-lg" width={200} height={200} />
          )}
          <p className="text-2xs text-[#767676] text-center">
            Не получается отсканировать? Введите вручную: <span className="font-mono select-all">{secret}</span>
          </p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            className="w-full text-center text-xl tracking-[0.5em] font-mono px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
          />
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-4 py-3 border border-red-200">{error}</p>}
          <button
            onClick={handleConfirm}
            disabled={busy || code.length !== 6}
            className="w-full text-base font-semibold bg-[#0A0A0A] text-white rounded-lg px-6 py-3 hover:opacity-85 transition-opacity disabled:opacity-40"
          >
            {busy ? 'Проверяем…' : 'Подтвердить и включить'}
          </button>
          <button onClick={() => setView('disabled')} className="w-full text-2xs text-[#767676] hover:text-[#0A0A0A] transition-colors text-center">
            Отмена
          </button>
        </div>
      )}

      {view === 'enabled' && (
        <>
          <p className="text-sm text-green-700 bg-green-50 rounded-lg px-4 py-3 border border-green-200 mb-3">
            Включена — при входе будет запрошен код.
          </p>
          <button
            onClick={() => setView('disabling')}
            className="w-full text-sm font-medium border-2 border-red-200 text-red-600 rounded-lg px-4 py-2.5 hover:bg-red-50 transition-colors"
          >
            Отключить
          </button>
        </>
      )}

      {view === 'disabling' && (
        <div className="space-y-3">
          <p className="text-sm text-[#767676]">Для отключения подтвердите текущий пароль.</p>
          <input
            type="password"
            autoFocus
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Текущий пароль"
            className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
          />
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-4 py-3 border border-red-200">{error}</p>}
          <button
            onClick={handleDisable}
            disabled={busy || !password}
            className="w-full text-sm font-medium bg-red-600 text-white rounded-lg px-4 py-2.5 hover:opacity-85 transition-opacity disabled:opacity-40"
          >
            {busy ? 'Отключаем…' : 'Подтвердить отключение'}
          </button>
          <button onClick={() => { setView('enabled'); setPassword(''); setError('') }} className="w-full text-2xs text-[#767676] hover:text-[#0A0A0A] transition-colors text-center">
            Отмена
          </button>
        </div>
      )}
    </div>
  )
}
