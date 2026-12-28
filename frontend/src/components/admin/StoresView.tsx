'use client'
import { useState } from 'react'
import { useAdminStores, useCreateStore, useUpdateStore, useDeleteStore } from '@/hooks/useStores'
import { DEFAULT_LOCALE } from '@/core/domain'
import type { Store } from '@/core/domain'
import { SkeletonRows } from './Skeleton'

/*
 * 23.09.2026: раньше раздел "Магазины" в админке (app/admin/page.tsx) был
 * просто списком карточек, прочитанных через useStores() (read-only DTO),
 * с кнопкой "Изменить данные" без единого обработчика — она физически
 * ничего не делала. Ни добавить, ни удалить магазин возможности не было
 * вообще ни на бэкенде, ни здесь. По прямому запросу владельца ("сделай
 * так чтобы информацию о магазинах можно было менять, добавлять новые,
 * удалять старые") — полноценный CRUD, по образцу CategoriesView.tsx.
 */

function getFields(store: Store, locale: 'ru' | 'uz' | 'en') {
  return store.translations.find(t => t.locale === locale)?.fields
    ?? store.translations.find(t => t.locale === DEFAULT_LOCALE)?.fields
    ?? { name: '', address: '', city: '', hours: '' }
}

const EMPTY_FORM = {
  names: { ru: '', uz: '', en: '' },
  addresses: { ru: '', uz: '', en: '' },
  cities: { ru: '', uz: '', en: '' },
  hours: { ru: '10:00–20:00', uz: '10:00–20:00', en: '10:00–20:00' },
  lat: '', lng: '', phone: '', contactPerson: '', isActive: true,
}

export default function StoresView() {
  const { data: stores, isLoading, refetch } = useAdminStores()
  const { createStore } = useCreateStore()
  const { updateStore } = useUpdateStore()
  const { deleteStore } = useDeleteStore()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Store | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState(EMPTY_FORM)
  const [activeLang, setActiveLang] = useState<'ru' | 'uz' | 'en'>('ru')

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  function openEdit(store: Store) {
    setEditing(store)
    const names = { ru: '', uz: '', en: '' }
    const addresses = { ru: '', uz: '', en: '' }
    const cities = { ru: '', uz: '', en: '' }
    const hours = { ru: '', uz: '', en: '' }
    store.translations.forEach(t => {
      names[t.locale] = t.fields.name
      addresses[t.locale] = t.fields.address
      cities[t.locale] = t.fields.city
      hours[t.locale] = t.fields.hours
    })
    setForm({
      names, addresses, cities, hours,
      lat: String(store.lat), lng: String(store.lng),
      phone: store.phone, contactPerson: store.contactPerson ?? '',
      isActive: store.isActive,
    })
    setModalOpen(true)
  }

  async function handleDelete(store: Store) {
    const result = await deleteStore(store.id)
    if (!result.ok) {
      // Оставляем карточку подтверждения открытой и показываем причину —
      // это обычно "к магазину привязаны сотрудники", человеку нужно
      // время прочитать, а не только увидеть мелькнувший тост.
      setDeleteError(result.reason ?? 'Не удалось удалить магазин')
    } else {
      showToast('Магазин удалён')
      setConfirmDeleteId(null)
      setDeleteError(null)
      refetch()
    }
  }

  async function handleSave() {
    if (!form.names.ru.trim() || !form.addresses.ru.trim() || !form.cities.ru.trim() || !form.phone.trim()) return
    const lat = parseFloat(form.lat)
    const lng = parseFloat(form.lng)
    if (Number.isNaN(lat) || Number.isNaN(lng)) return

    const translations = (['ru', 'uz', 'en'] as const).map(locale => ({
      locale,
      fields: {
        name: form.names[locale] || form.names.ru,
        address: form.addresses[locale] || form.addresses.ru,
        city: form.cities[locale] || form.cities.ru,
        hours: form.hours[locale] || form.hours.ru,
      },
    }))

    setSaving(true)
    try {
      if (editing) {
        await updateStore(editing.id, {
          translations, lat, lng, phone: form.phone,
          contactPerson: form.contactPerson || null, isActive: form.isActive,
        })
        showToast('Магазин обновлён')
      } else {
        await createStore({
          translations, lat, lng, phone: form.phone,
          contactPerson: form.contactPerson || undefined, isActive: form.isActive,
        })
        showToast('Магазин добавлен')
      }
      setModalOpen(false)
      refetch()
    } catch {
      // useCreateStore/useUpdateStore уже кладут текст ошибки в error —
      // ниже под кнопкой "Сохранить"; модалку не закрываем, чтобы не терять ввод.
    } finally {
      setSaving(false)
    }
  }

  if (isLoading) {
    return <SkeletonRows count={2} />
  }

  return (
    <div className="space-y-4">

      {toast && (
        <div className="fixed top-6 right-6 z-[200] bg-[#0A0A0A] text-white text-sm px-5 py-3.5 rounded-lg shadow-lg max-w-sm">
          {toast}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-base text-[#767676]">{stores?.length ?? 0} {(stores?.length ?? 0) === 1 ? 'магазин' : 'магазинов'}</p>
        <button onClick={openCreate} className="flex items-center gap-2 bg-[#0A0A0A] text-white px-5 py-3 rounded-lg text-base font-medium hover:opacity-85 transition-opacity">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Добавить магазин
        </button>
      </div>

      {!stores || stores.length === 0 ? (
        <div className="bg-white border border-[#E8E8E8] rounded-lg p-16 text-center">
          <p className="text-base text-[#767676] mb-4">Магазинов пока нет — на сайте не покажется ни один адрес</p>
          <button onClick={openCreate} className="text-base bg-[#0A0A0A] text-white rounded-lg px-6 py-3 hover:opacity-85 transition-opacity">
            Добавить первый магазин
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {stores.map((store, i) => {
            const f = getFields(store, 'ru')
            return (
              <div key={store.id} className="bg-white border border-[#E8E8E8] rounded-lg p-6">
                <div className="flex items-start justify-between mb-2">
                  <p className="text-2xs text-[#767676] tracking-wider uppercase">Магазин {i + 1}</p>
                  {!store.isActive && (
                    <span className="text-2xs px-2 py-0.5 rounded-full bg-[#F0F0F0] text-[#767676]">Скрыт с сайта</span>
                  )}
                </div>
                <h3 className="text-base font-semibold text-[#0A0A0A] mb-1">{f.name}</h3>
                <p className="text-sm text-[#767676] mb-1">{f.address}, {f.city}</p>
                <p className="text-sm text-[#767676] mb-4">{f.hours} · {store.phone}</p>
                <div className="flex items-center gap-2">
                  <button onClick={() => openEdit(store)} className="flex-1 text-sm font-medium border-2 border-[#E8E8E8] rounded-lg py-2.5 hover:border-[#0A0A0A] transition-colors">
                    Изменить
                  </button>
                  {confirmDeleteId === store.id ? (
                    <div className="flex-1">
                      <div className="flex gap-1.5">
                        <button onClick={() => handleDelete(store)} className="flex-1 text-sm font-medium bg-red-600 text-white rounded-lg py-2.5 hover:bg-red-700 transition-colors">Да, удалить</button>
                        <button onClick={() => { setConfirmDeleteId(null); setDeleteError(null) }} className="px-3 text-sm border-2 border-[#E8E8E8] rounded-lg">✕</button>
                      </div>
                      {deleteError && <p className="text-xs text-red-600 mt-2">{deleteError}</p>}
                    </div>
                  ) : (
                    <button onClick={() => { setConfirmDeleteId(store.id); setDeleteError(null) }} className="flex-1 text-sm font-medium text-red-600 border-2 border-red-200 rounded-lg py-2.5 hover:bg-red-50 transition-colors">
                      Удалить
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/50" onClick={() => setModalOpen(false)}>
          <div className="bg-white w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-lg" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-[#E8E8E8] px-5 sm:px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#0A0A0A]">{editing ? 'Изменить магазин' : 'Новый магазин'}</h2>
              <button onClick={() => setModalOpen(false)} className="w-9 h-9 flex items-center justify-center text-[#767676] hover:text-[#0A0A0A]">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              <div>
                <div className="flex gap-1 mb-3 bg-[#F0F0F0] rounded-lg p-1 w-fit">
                  {(['ru','uz','en'] as const).map(lang => (
                    <button
                      key={lang}
                      onClick={() => setActiveLang(lang)}
                      className={`px-4 py-2 text-sm font-medium rounded-md transition-all relative ${activeLang === lang ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#767676]'}`}
                    >
                      {lang.toUpperCase()}
                      {!form.names[lang]?.trim() && lang === 'ru' && <span className="ml-1 text-red-500">*</span>}
                    </button>
                  ))}
                </div>

                <div className="space-y-3">
                  <input
                    value={form.names[activeLang]}
                    onChange={e => setForm(p => ({ ...p, names: { ...p.names, [activeLang]: e.target.value } }))}
                    placeholder={activeLang === 'ru' ? 'Название (например: Магазин ЦУМ)' : activeLang === 'uz' ? "Nomi (masalan: TsUM do'koni)" : 'Name (e.g: TsUM Store)'}
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                  />
                  <input
                    value={form.addresses[activeLang]}
                    onChange={e => setForm(p => ({ ...p, addresses: { ...p.addresses, [activeLang]: e.target.value } }))}
                    placeholder={activeLang === 'ru' ? 'Адрес' : activeLang === 'uz' ? 'Manzil' : 'Address'}
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      value={form.cities[activeLang]}
                      onChange={e => setForm(p => ({ ...p, cities: { ...p.cities, [activeLang]: e.target.value } }))}
                      placeholder={activeLang === 'ru' ? 'Город' : activeLang === 'uz' ? 'Shahar' : 'City'}
                      className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                    />
                    <input
                      value={form.hours[activeLang]}
                      onChange={e => setForm(p => ({ ...p, hours: { ...p.hours, [activeLang]: e.target.value } }))}
                      placeholder={activeLang === 'ru' ? 'Часы работы' : activeLang === 'uz' ? 'Ish vaqti' : 'Hours'}
                      className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2.5">Контакты и координаты</label>
                <div className="space-y-3">
                  <input
                    value={form.phone}
                    onChange={e => setForm(p => ({ ...p, phone: e.target.value }))}
                    placeholder="Телефон (+998 ...)"
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                  />
                  <input
                    value={form.contactPerson}
                    onChange={e => setForm(p => ({ ...p, contactPerson: e.target.value }))}
                    placeholder="Контактное лицо (необязательно)"
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      value={form.lat}
                      onChange={e => setForm(p => ({ ...p, lat: e.target.value }))}
                      placeholder="Широта (lat), напр. 40.389"
                      inputMode="decimal"
                      className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                    />
                    <input
                      value={form.lng}
                      onChange={e => setForm(p => ({ ...p, lng: e.target.value }))}
                      placeholder="Долгота (lng), напр. 71.783"
                      inputMode="decimal"
                      className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                    />
                  </div>
                  <p className="text-xs text-[#767676]">Координаты нужны для карты на странице «Магазины» — найдите точку на Google Maps, зажмите на ней и скопируйте цифры.</p>
                </div>
              </div>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={e => setForm(p => ({ ...p, isActive: e.target.checked }))}
                  className="w-5 h-5 accent-[#0A0A0A]"
                />
                <span className="text-sm text-[#0A0A0A]">Показывать на сайте</span>
              </label>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-[#E8E8E8] px-5 sm:px-6 py-4 flex flex-col sm:flex-row gap-3">
              <button onClick={() => setModalOpen(false)} className="order-2 sm:order-1 text-base px-5 py-3 border-2 border-[#E8E8E8] rounded-lg hover:border-[#0A0A0A] transition-colors">Отмена</button>
              <button
                onClick={handleSave}
                disabled={saving || !form.names.ru.trim() || !form.addresses.ru.trim() || !form.cities.ru.trim() || !form.phone.trim() || !form.lat || !form.lng}
                className="order-1 sm:order-2 flex-1 text-base font-semibold bg-[#0A0A0A] text-white rounded-lg px-6 py-3 hover:opacity-85 transition-opacity disabled:opacity-40"
              >
                {saving ? 'Сохранение…' : editing ? 'Сохранить' : 'Создать магазин'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
