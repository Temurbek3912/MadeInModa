'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import TotpSection from './TotpSection'

interface Props {
  onClose: () => void
}

/**
 * 2026-08-01: ни смена собственного пароля, ни "выйти со всех устройств"
 * нигде не были доступны в интерфейсе — backend это уже умел
 * (`POST /auth/change-password`, `POST /auth/logout-all`), но ни один
 * компонент их не вызывал. Стиль модалки — тот же, что уже используется
 * для смены пароля сотрудника в EmployeesView.tsx.
 */
export default function MyAccountModal({ onClose }: Props) {
  const { user, changePassword, logoutAll } = useAuth()
  const router = useRouter()

  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [isLoggingOutAll, setIsLoggingOutAll] = useState(false)

  const passwordsMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword
  const canSubmit = oldPassword.length > 0 && newPassword.length >= 8 && newPassword === confirmPassword

  async function handleChangePassword() {
    if (!canSubmit) return
    setIsSubmitting(true)
    setError('')
    const result = await changePassword(oldPassword, newPassword)
    setIsSubmitting(false)
    if (!result.ok) {
      setError(result.reason || 'Не удалось сменить пароль')
      return
    }
    setSuccess(true)
    setOldPassword('')
    setNewPassword('')
    setConfirmPassword('')
  }

  async function handleLogoutAll() {
    setIsLoggingOutAll(true)
    await logoutAll()
    router.push('/admin/login')
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="border-b border-[#E8E8E8] px-5 sm:px-6 py-4">
          <h2 className="text-lg font-semibold text-[#0A0A0A]">Мой аккаунт</h2>
          <p className="text-sm text-[#767676] mt-1">{user?.fullName}</p>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-[#0A0A0A] mb-3">Сменить пароль</h3>

            {success ? (
              <p className="text-sm text-green-700 bg-green-50 rounded-lg px-4 py-3 border border-green-200">
                Пароль изменён.
              </p>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm text-[#767676] mb-1.5">Текущий пароль</label>
                  <input
                    type="password"
                    autoFocus
                    value={oldPassword}
                    onChange={e => setOldPassword(e.target.value)}
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#767676] mb-1.5">Новый пароль</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Минимум 8 символов"
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#767676] mb-1.5">Повторите новый пароль</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    className={`w-full text-base px-4 py-3 border-2 rounded-lg focus:outline-none transition-colors ${
                      passwordsMismatch ? 'border-red-400' : 'border-[#E8E8E8] focus:border-[#0A0A0A]'
                    }`}
                  />
                  {passwordsMismatch && <p className="text-sm text-red-500 mt-1.5">Пароли не совпадают</p>}
                </div>

                {error && (
                  <p className="text-sm text-red-600 bg-red-50 rounded-lg px-4 py-3 border border-red-200">{error}</p>
                )}

                <button
                  onClick={handleChangePassword}
                  disabled={!canSubmit || isSubmitting}
                  className="w-full text-base font-semibold bg-[#0A0A0A] text-white rounded-lg px-6 py-3 hover:opacity-85 transition-opacity disabled:opacity-40"
                >
                  {isSubmitting ? 'Сохранение…' : 'Сменить пароль'}
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-[#E8E8E8] pt-4">
            <TotpSection />
          </div>

          <div className="border-t border-[#E8E8E8] pt-4">
            <h3 className="text-base font-semibold text-[#0A0A0A] mb-2">Активные сессии</h3>
            <p className="text-sm text-[#767676] mb-3">
              Завершит вход на всех устройствах, включая это — потребуется войти заново.
            </p>
            <button
              onClick={handleLogoutAll}
              disabled={isLoggingOutAll}
              className="w-full text-sm font-medium border-2 border-red-200 text-red-600 rounded-lg px-4 py-2.5 hover:bg-red-50 transition-colors disabled:opacity-40"
            >
              {isLoggingOutAll ? 'Выполняется…' : 'Выйти со всех устройств'}
            </button>
          </div>
        </div>

        <div className="border-t border-[#E8E8E8] px-5 sm:px-6 py-4">
          <button onClick={onClose} className="w-full text-base px-5 py-3 border-2 border-[#E8E8E8] rounded-lg hover:border-[#0A0A0A] transition-colors">
            Закрыть
          </button>
        </div>
      </div>
    </div>
  )
}
