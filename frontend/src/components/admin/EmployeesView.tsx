'use client'
import { useState } from 'react'
import {
  useEmployees, useCreateEmployee, useUpdateEmployee,
  useChangeEmployeePassword, useDeleteEmployee, useToggleEmployeeActive,
  useRevokeEmployeeSessions,
} from '@/hooks/useEmployees'
import { useStores } from '@/hooks/useStores'
import { useAuth } from '@/hooks/useAuth'
import { SkeletonRows } from './Skeleton'
import { ROLE_LABELS, ROLE_DESCRIPTIONS, ALL_PERMISSIONS, ROLE_DEFAULT_PERMISSIONS, DEFAULT_LOCALE } from '@/core/domain'
import type { Employee, RoleName, Permission } from '@/core/domain'

const ROLE_COLORS: Record<string, string> = {
  administrator: 'bg-purple-100 text-purple-700',
  manager: 'bg-blue-100 text-blue-700',
  seller: 'bg-gray-200 text-gray-600',
}

/**
 * 29.10.2026: backend требует пароль не короче 8 символов (`Field(min_length=8)` в
 * `AdminPasswordResetInput` и `EmployeeCreateInput`). Раньше форма смены пароля пропускала от
 * 4 символов и не ловила ошибку — владелец жал «Сохранить» и получал немой `422` в консоли.
 * Число держим здесь одним местом и показываем человеку до отправки.
 */
const MIN_PASSWORD_LENGTH = 8

function passwordHint(length: number): string {
  if (length === 0) return `Минимум ${MIN_PASSWORD_LENGTH} символов`
  if (length < MIN_PASSWORD_LENGTH) return `Ещё ${MIN_PASSWORD_LENGTH - length} — минимум ${MIN_PASSWORD_LENGTH} символов`
  return 'Подходит'
}

export default function EmployeesView() {
  const { data: employees, isLoading, refetch } = useEmployees()
  const { data: stores } = useStores(DEFAULT_LOCALE)
  const { createEmployee } = useCreateEmployee()
  const { updateEmployee } = useUpdateEmployee()
  const { changePassword } = useChangeEmployeePassword()
  const { deleteEmployee } = useDeleteEmployee()
  const { toggleActive } = useToggleEmployeeActive()
  const { revokeSessions } = useRevokeEmployeeSessions()
  const { can } = useAuth()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [passwordModalFor, setPasswordModalFor] = useState<Employee | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [formError, setFormError] = useState('')

  const [form, setForm] = useState({
    fullName: '', login: '', password: '', role: 'seller' as RoleName,
    storeId: '', phone: '', permissions: [] as Permission[],
  })

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  function openCreate() {
    setEditing(null)
    setFormError('')
    setForm({ fullName: '', login: '', password: '', role: 'seller', storeId: stores?.[0]?.id ?? '', phone: '', permissions: ROLE_DEFAULT_PERMISSIONS.seller })
    setModalOpen(true)
  }

  function openEdit(emp: Employee) {
    setEditing(emp)
    setFormError('')
    setForm({
      fullName: emp.fullName, login: emp.login, password: '',
      role: emp.role as RoleName, storeId: emp.storeId || '', phone: emp.phone || '',
      permissions: emp.permissions,
    })
    setModalOpen(true)
  }

  function handleRoleChange(role: RoleName) {
    setForm(p => ({ ...p, role, permissions: role === 'owner' ? [] : ROLE_DEFAULT_PERMISSIONS[role] }))
  }

  function togglePermission(perm: Permission) {
    setForm(p => ({
      ...p,
      permissions: p.permissions.includes(perm) ? p.permissions.filter(x => x !== perm) : [...p.permissions, perm],
    }))
  }

  async function handleSave() {
    setFormError('')
    if (!form.fullName || !form.login) return

    if (editing) {
      const result = await updateEmployee(editing.id, {
        fullName: form.fullName, login: form.login, role: form.role,
        storeId: form.storeId || undefined, phone: form.phone, permissions: form.permissions,
      })
      if (!result.ok) { setFormError(result.reason || 'Ошибка'); return }
      showToast('Данные сотрудника обновлены')
    } else {
      if (!form.password) { setFormError('Укажите пароль для нового сотрудника'); return }
      if (form.password.length < MIN_PASSWORD_LENGTH) {
        setFormError(`Пароль слишком короткий: минимум ${MIN_PASSWORD_LENGTH} символов`)
        return
      }
      const result = await createEmployee({
        fullName: form.fullName, login: form.login, password: form.password,
        role: form.role, storeId: form.storeId || undefined, phone: form.phone, permissions: form.permissions,
      })
      if (!result.ok) { setFormError(result.reason || 'Ошибка'); return }
      showToast('Сотрудник создан, может входить по логину и паролю')
    }
    setModalOpen(false)
    refetch()
  }

  async function handleDelete(emp: Employee) {
    await deleteEmployee(emp.id)
    showToast(`Сотрудник ${emp.fullName} удалён, доступ отозван`)
    setConfirmDeleteId(null)
    refetch()
  }

  function closePasswordModal() {
    setPasswordModalFor(null)
    setNewPassword('')
    setPasswordError('')
  }

  async function handleChangePassword() {
    if (!passwordModalFor || passwordSaving) return
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(`Пароль слишком короткий: минимум ${MIN_PASSWORD_LENGTH} символов`)
      return
    }
    setPasswordSaving(true)
    setPasswordError('')
    try {
      await changePassword(passwordModalFor.id, newPassword)
    } catch (err) {
      // Раньше исключение вылетало наружу («Uncaught (in promise)»), окно оставалось открытым
      // без единого слова. Показываем причину прямо в окне.
      const status = (err as { status?: number } | null)?.status
      setPasswordError(
        status === 422
          ? `Сервер не принял пароль: минимум ${MIN_PASSWORD_LENGTH} символов`
          : status === 403
            ? 'Нет прав менять пароль сотрудников'
            : err instanceof Error && err.message
              ? err.message
              : 'Не удалось изменить пароль',
      )
      setPasswordSaving(false)
      return
    }
    setPasswordSaving(false)
    showToast(`Пароль для ${passwordModalFor.fullName} изменён`)
    closePasswordModal()
  }

  async function handleRevokeSessions(emp: Employee) {
    await revokeSessions(emp.id)
    showToast(`Все сессии сотрудника ${emp.fullName} завершены`)
  }

  async function handleToggleActive(id: string) {
    await toggleActive(id)
    refetch()
  }

  const groupedPermissions = ALL_PERMISSIONS.reduce((acc, p) => {
    if (!acc[p.group]) acc[p.group] = []
    acc[p.group].push(p)
    return acc
  }, {} as Record<string, typeof ALL_PERMISSIONS>)

  return (
    <div className="space-y-4">

      {toast && (
        <div className="fixed top-6 right-6 z-[200] bg-[#0A0A0A] text-white text-sm px-5 py-3.5 rounded-lg shadow-lg max-w-sm">
          {toast}
        </div>
      )}

      <div className="bg-[#F0E0B8]/30 border border-[#B8964A]/40 rounded-lg px-4 py-3.5">
        <p className="text-sm text-[#0A0A0A]">
          Владелец входит отдельно через <strong>/admin/owner-login</strong> и не отображается в этом списке.
          Здесь управляются только сотрудники.
        </p>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-base text-[#767676]">{employees?.length ?? 0} сотрудников · {employees?.filter(e => e.isActive).length ?? 0} активны</p>
        <button onClick={openCreate} className="flex items-center gap-2 bg-[#0A0A0A] text-white px-5 py-3 rounded-lg text-base font-medium hover:opacity-85 transition-opacity">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Добавить сотрудника
        </button>
      </div>

      {/* Карточки сотрудников вместо таблицы — читаемо на любом экране */}
      {isLoading ? (
        <SkeletonRows count={4} />
      ) : !employees || employees.length === 0 ? (
        <div className="bg-white border border-[#E8E8E8] rounded-lg p-16 text-center">
          <p className="text-base text-[#767676]">Сотрудников пока нет</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {employees.map(emp => {
            const store = stores?.find(s => s.id === emp.storeId)
            return (
              <div key={emp.id} className="bg-white border border-[#E8E8E8] rounded-lg p-4">
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-11 h-11 rounded-full bg-[#B8964A] flex items-center justify-center text-base font-bold text-white flex-shrink-0">
                    {emp.fullName.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-semibold text-[#0A0A0A]">{emp.fullName}</p>
                    <p className="text-sm text-[#767676]">{emp.login} {emp.phone && `· ${emp.phone}`}</p>
                  </div>
                  <button
                    onClick={() => handleToggleActive(emp.id)}
                    className={`text-xs font-medium px-3 py-1.5 rounded-full flex-shrink-0 transition-colors ${
                      emp.isActive ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-200 text-gray-500 hover:bg-gray-300'
                    }`}
                  >
                    {emp.isActive ? 'Активен' : 'Заблокирован'}
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${ROLE_COLORS[emp.role]}`}>{ROLE_LABELS[emp.role]}</span>
                  {store && <span className="text-xs text-[#767676]">{store.name}</span>}
                  {emp.lastLoginAt && (
                    <span className="text-xs text-[#999]">
                      Вход: {new Date(emp.lastLoginAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button onClick={() => openEdit(emp)} className="text-sm font-medium border-2 border-[#E8E8E8] rounded-lg px-3.5 py-2 hover:border-[#0A0A0A] transition-colors">
                    Изменить
                  </button>
                  <button onClick={() => setPasswordModalFor(emp)} className="text-sm font-medium border-2 border-[#E8E8E8] rounded-lg px-3.5 py-2 hover:border-[#0A0A0A] transition-colors">
                    Сменить пароль
                  </button>
                  {can('employees.manage') && (
                    <button
                      onClick={() => handleRevokeSessions(emp)}
                      title="Немедленно завершить все активные сессии этого сотрудника на всех устройствах"
                      className="text-sm font-medium border-2 border-[#E8E8E8] rounded-lg px-3.5 py-2 hover:border-[#0A0A0A] transition-colors"
                    >
                      Завершить сессии
                    </button>
                  )}
                  {confirmDeleteId === emp.id ? (
                    <span className="flex gap-2">
                      <button onClick={() => handleDelete(emp)} className="text-sm font-medium bg-red-600 text-white rounded-lg px-3.5 py-2 hover:bg-red-700 transition-colors">Да, удалить</button>
                      <button onClick={() => setConfirmDeleteId(null)} className="text-sm border-2 border-[#E8E8E8] rounded-lg px-3.5 py-2">Нет</button>
                    </span>
                  ) : (
                    <button onClick={() => setConfirmDeleteId(emp.id)} className="text-sm font-medium text-red-600 border-2 border-red-200 rounded-lg px-3.5 py-2 hover:bg-red-50 transition-colors">
                      Удалить
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="bg-white border border-[#E8E8E8] rounded-lg p-5">
        <h3 className="text-base font-semibold text-[#0A0A0A] mb-4">Роли и права доступа</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          {(['administrator', 'manager', 'seller'] as const).map(key => (
            <div key={key} className="flex items-start gap-3">
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full flex-shrink-0 ${ROLE_COLORS[key]}`}>{ROLE_LABELS[key]}</span>
              <p className="text-sm text-[#767676]">{ROLE_DESCRIPTIONS[key]}</p>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/50" onClick={() => setModalOpen(false)}>
          <div className="bg-white w-full sm:max-w-lg h-[95vh] sm:h-auto sm:max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-lg" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-[#E8E8E8] px-5 sm:px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#0A0A0A]">{editing ? 'Изменить сотрудника' : 'Новый сотрудник'}</h2>
              <button onClick={() => setModalOpen(false)} className="w-9 h-9 flex items-center justify-center text-[#767676] hover:text-[#0A0A0A]">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-5">
              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Полное имя</label>
                <input
                  value={form.fullName}
                  onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))}
                  placeholder="Иванова Дилноза"
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Логин</label>
                  <input
                    value={form.login}
                    onChange={e => setForm(p => ({ ...p, login: e.target.value }))}
                    placeholder="dilnoza.admin"
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                  />
                </div>
                {!editing && (
                  <div>
                    <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Пароль</label>
                    <input
                      type="password"
                      value={form.password}
                      onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                    />
                    <p className="text-sm mt-2 text-[var(--gray)]">{passwordHint(form.password.length)}</p>
                  </div>
                )}
              </div>
              {editing && (
                <p className="text-sm text-[#767676] -mt-2">Чтобы изменить пароль, используйте кнопку «Сменить пароль» в карточке сотрудника.</p>
              )}
              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Телефон</label>
                <input
                  value={form.phone}
                  onChange={e => setForm(p => ({ ...p, phone: e.target.value }))}
                  placeholder="+998 90 123 45 67"
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Роль</label>
                  <select
                    value={form.role}
                    onChange={e => handleRoleChange(e.target.value as RoleName)}
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                  >
                    <option value="administrator">Администратор</option>
                    <option value="manager">Менеджер</option>
                    <option value="seller">Продавец</option>
                  </select>
                </div>
                <div>
                  <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Магазин</label>
                  <select
                    value={form.storeId}
                    onChange={e => setForm(p => ({ ...p, storeId: e.target.value }))}
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                  >
                    <option value="">Все магазины</option>
                    {stores?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Права доступа</label>
                <p className="text-sm text-[#767676] mb-3">Роль задаёт права по умолчанию — здесь можно вручную расширить или сократить их (например, при повышении сотрудника).</p>
                <div className="space-y-4 border-2 border-[#E8E8E8] rounded-lg p-4 max-h-64 overflow-y-auto">
                  {Object.entries(groupedPermissions).map(([group, perms]) => (
                    <div key={group}>
                      <p className="text-sm font-medium text-[#767676] mb-2">{group}</p>
                      <div className="space-y-1.5">
                        {perms.map(perm => (
                          <label key={perm.key} className="flex items-center gap-3 py-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.permissions.includes(perm.key)}
                              onChange={() => togglePermission(perm.key)}
                              className="w-5 h-5 cursor-pointer flex-shrink-0"
                            />
                            <span className="text-base">{perm.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {formError && (
                <p className="text-sm text-red-600 bg-red-50 rounded-lg px-4 py-3 border border-red-200">{formError}</p>
              )}
            </div>
            <div className="sticky bottom-0 bg-white border-t border-[#E8E8E8] px-5 sm:px-6 py-4 flex flex-col sm:flex-row gap-3">
              <button onClick={() => setModalOpen(false)} className="order-2 sm:order-1 text-base px-5 py-3 border-2 border-[#E8E8E8] rounded-lg hover:border-[#0A0A0A] transition-colors">Отмена</button>
              <button onClick={handleSave} disabled={!form.fullName || !form.login} className="order-1 sm:order-2 flex-1 text-base font-semibold bg-[#0A0A0A] text-white rounded-lg px-6 py-3 hover:opacity-85 transition-opacity disabled:opacity-40">
                {editing ? 'Сохранить' : 'Создать сотрудника'}
              </button>
            </div>
          </div>
        </div>
      )}

      {passwordModalFor && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/50" onClick={closePasswordModal}>
          <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-lg" onClick={e => e.stopPropagation()}>
            <div className="border-b border-[#E8E8E8] px-5 sm:px-6 py-4">
              <h2 className="text-lg font-semibold text-[#0A0A0A]">Новый пароль для {passwordModalFor.fullName}</h2>
              <p className="text-sm text-[#767676] mt-1">Логин <strong>{passwordModalFor.login}</strong> останется прежним</p>
            </div>
            <div className="p-5 sm:p-6">
              <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Новый пароль</label>
              <input
                type="password"
                autoFocus
                value={newPassword}
                onChange={e => { setNewPassword(e.target.value); if (passwordError) setPasswordError('') }}
                onKeyDown={e => { if (e.key === 'Enter') void handleChangePassword() }}
                placeholder={`Минимум ${MIN_PASSWORD_LENGTH} символов`}
                autoComplete="new-password"
                aria-describedby="employee-password-hint"
                className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
              />
              <p id="employee-password-hint" className="text-sm mt-2 text-[var(--gray)]">
                {passwordHint(newPassword.length)}
              </p>
              {passwordError && (
                <p role="alert" className="text-sm mt-2 font-medium text-[var(--rose-text)]">{passwordError}</p>
              )}
            </div>
            <div className="border-t border-[#E8E8E8] px-5 sm:px-6 py-4 flex flex-col sm:flex-row gap-3">
              <button onClick={closePasswordModal} className="order-2 sm:order-1 text-base px-5 py-3 border-2 border-[#E8E8E8] rounded-lg hover:border-[#0A0A0A] transition-colors">Отмена</button>
              <button onClick={() => void handleChangePassword()} disabled={newPassword.length < MIN_PASSWORD_LENGTH || passwordSaving} className="order-1 sm:order-2 flex-1 text-base font-semibold bg-[#0A0A0A] text-white rounded-lg px-6 py-3 hover:opacity-85 transition-opacity disabled:opacity-40">
                {passwordSaving ? 'Сохраняю…' : 'Сохранить новый пароль'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
