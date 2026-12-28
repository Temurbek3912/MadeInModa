'use client'
import { useState } from 'react'
import { useDiscountCampaigns } from '@/hooks/useDiscountCampaigns'
import { useAdminProducts } from '@/hooks/useProducts'
import { useAdminCategories } from '@/hooks/useCategories'
import { resolveProductTranslation, resolveCategoryTranslation, DEFAULT_LOCALE } from '@/core/domain'
import type { Discount, DiscountType } from '@/core/domain'
import { SkeletonRows } from './Skeleton'

type Target = 'products' | 'category'

type Status = 'pending' | 'active' | 'expired'

function statusOf(d: Discount): Status {
  if (!d.isActive) return 'expired'
  if (d.appliedAt) return 'active'
  return 'pending'
}

const STATUS_LABEL: Record<Status, string> = { pending: 'Ожидает начала', active: 'Действует', expired: 'Завершена' }
const STATUS_STYLE: Record<Status, string> = {
  pending: 'bg-amber-100 text-amber-700',
  active: 'bg-green-100 text-green-700',
  expired: 'bg-gray-100 text-gray-500',
}

function toLocalInputValue(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function DiscountsView() {
  const { discounts, isLoading, isSubmitting, submitError, create, remove } = useDiscountCampaigns()
  const { data: products } = useAdminProducts()
  const { data: categories } = useAdminCategories()
  const activeProducts = products?.filter(p => p.status === 'active') ?? []

  const [modalOpen, setModalOpen] = useState(false)
  const [target, setTarget] = useState<Target>('products')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [query, setQuery] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [type, setType] = useState<DiscountType>('percentage')
  const [value, setValue] = useState('20')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')

  const normalizedQuery = query.trim().toLowerCase()
  const matchingProducts =
    normalizedQuery.length === 0
      ? []
      : activeProducts
          .filter(p => !selectedIds.includes(p.id))
          .filter(p => {
            const name = resolveProductTranslation(p, DEFAULT_LOCALE, DEFAULT_LOCALE).name
            return name.toLowerCase().includes(normalizedQuery) || p.brand.toLowerCase().includes(normalizedQuery)
          })
          .slice(0, 20)

  function openModal() {
    setTarget('products')
    setSelectedIds([])
    setCategoryId('')
    setQuery('')
    setPickerOpen(false)
    setType('percentage')
    setValue('20')
    const now = new Date()
    const inMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
    setStartsAt(toLocalInputValue(now.toISOString()))
    setEndsAt(toLocalInputValue(inMonth.toISOString()))
    setModalOpen(true)
  }

  function addProduct(id: string) {
    setSelectedIds(p => [...p, id])
    setQuery('')
  }

  function removeSelected(id: string) {
    setSelectedIds(p => p.filter(x => x !== id))
  }

  const canSubmit = target === 'products' ? selectedIds.length > 0 : categoryId !== ''

  async function handleSubmit() {
    if (!canSubmit || !startsAt || !endsAt) return
    const ok = await create({
      ...(target === 'products' ? { productIds: selectedIds } : { categoryId }),
      type,
      value: Number(value),
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
    })
    if (ok) setModalOpen(false)
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-[#767676]">
          Скидка сама включается в указанную дату и сама возвращает цену обратно после окончания срока.
        </p>
        <button
          onClick={openModal}
          className="text-base font-medium px-5 py-2.5 bg-[#0A0A0A] text-white rounded-lg hover:bg-[#2A2A2A] transition-colors"
        >
          + Новая акция
        </button>
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-4"><SkeletonRows count={4} /></div>
        ) : !discounts || discounts.length === 0 ? (
          <p className="p-12 text-center text-sm text-[#767676]">Пока нет ни одной акции</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-[#E8E8E8] text-2xs uppercase tracking-wider text-[#767676]">
                <th className="px-4 py-3 font-medium">Товар</th>
                <th className="px-4 py-3 font-medium">Скидка</th>
                <th className="px-4 py-3 font-medium">Период</th>
                <th className="px-4 py-3 font-medium">Статус</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {discounts.map(d => {
                const status = statusOf(d)
                return (
                  <tr key={d.id} className="border-b border-[#F0F0F0] last:border-b-0">
                    <td className="px-4 py-3 text-base text-[#0A0A0A]">
                      {d.categoryId ? (
                        <span>
                          <span className="text-2xs uppercase tracking-wider text-[#767676] mr-1.5">Категория</span>
                          {d.categoryName ?? '—'}
                        </span>
                      ) : (
                        d.productName ?? '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-base text-[#0A0A0A]">
                      {d.type === 'percentage' ? `${d.value}%` : `${d.value.toLocaleString('ru-RU')} сум`}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#767676]">
                      {new Date(d.startsAt).toLocaleDateString('ru-RU')} – {new Date(d.endsAt).toLocaleDateString('ru-RU')}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-sm font-medium px-2.5 py-1 rounded-full ${STATUS_STYLE[status]}`}>
                        {STATUS_LABEL[status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {status !== 'expired' && (
                        <button
                          onClick={() => remove(d.id)}
                          className="text-sm font-medium text-[#767676] underline underline-offset-2 hover:text-[#0A0A0A]"
                        >
                          Отменить
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
          <div
            className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="font-serif text-xl font-normal text-[#0A0A0A]">Новая акция</h3>

            <div>
              <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Применить к</label>
              <div className="flex gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => setTarget('products')}
                  className={`flex-1 text-sm font-medium px-4 py-2.5 rounded-lg border-2 transition-colors ${
                    target === 'products' ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white' : 'border-[#E8E8E8] text-[#767676] hover:border-[#0A0A0A]'
                  }`}
                >
                  Товар(ы)
                </button>
                <button
                  type="button"
                  onClick={() => setTarget('category')}
                  className={`flex-1 text-sm font-medium px-4 py-2.5 rounded-lg border-2 transition-colors ${
                    target === 'category' ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white' : 'border-[#E8E8E8] text-[#767676] hover:border-[#0A0A0A]'
                  }`}
                >
                  Вся категория
                </button>
              </div>

              {target === 'category' ? (
                <select
                  value={categoryId}
                  onChange={e => setCategoryId(e.target.value)}
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                >
                  <option value="">Выберите категорию…</option>
                  {(categories ?? []).map(c => (
                    <option key={c.id} value={c.id}>
                      {resolveCategoryTranslation(c, DEFAULT_LOCALE, DEFAULT_LOCALE).name}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  {selectedIds.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      {selectedIds.map(id => {
                        const p = activeProducts.find(x => x.id === id)
                        const name = p ? resolveProductTranslation(p, DEFAULT_LOCALE, DEFAULT_LOCALE).name : id
                        return (
                          <span key={id} className="inline-flex items-center gap-1.5 text-sm bg-[#F0F0F0] rounded-full px-3 py-1.5">
                            {name}
                            <button onClick={() => removeSelected(id)} className="text-[#767676] hover:text-[#0A0A0A]">✕</button>
                          </span>
                        )
                      })}
                    </div>
                  )}
                  <div className="relative">
                    <input
                      type="text"
                      value={query}
                      onChange={e => { setQuery(e.target.value); setPickerOpen(true) }}
                      onFocus={() => setPickerOpen(true)}
                      placeholder="Начните вводить название или бренд, чтобы добавить товар..."
                      className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                    />
                    {pickerOpen && normalizedQuery.length > 0 && (
                      <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-white border-2 border-[#E8E8E8] rounded-lg shadow-lg max-h-56 overflow-y-auto">
                        {matchingProducts.length === 0 ? (
                          <p className="px-4 py-3 text-sm text-[#767676]">Ничего не найдено</p>
                        ) : (
                          matchingProducts.map(p => {
                            const name = resolveProductTranslation(p, DEFAULT_LOCALE, DEFAULT_LOCALE).name
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => addProduct(p.id)}
                                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FAFAFA] border-b border-[#F0F0F0] last:border-b-0"
                              >
                                <span className="text-base text-[#0A0A0A]">{name}</span>
                                <span className="text-sm text-[#767676]">{p.brand}</span>
                              </button>
                            )
                          })
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Тип скидки</label>
                <select
                  value={type}
                  onChange={e => setType(e.target.value as DiscountType)}
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                >
                  <option value="percentage">Процент</option>
                  <option value="fixed_amount">Фикс. сумма</option>
                </select>
              </div>
              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">
                  {type === 'percentage' ? 'Скидка, %' : 'Скидка, сум'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={type === 'percentage' ? 100 : undefined}
                  value={value}
                  onChange={e => setValue(e.target.value)}
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Начало</label>
                <input
                  type="datetime-local"
                  value={startsAt}
                  onChange={e => setStartsAt(e.target.value)}
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Окончание</label>
                <input
                  type="datetime-local"
                  value={endsAt}
                  onChange={e => setEndsAt(e.target.value)}
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                />
              </div>
            </div>

            {submitError && <p className="text-sm text-red-600">{submitError}</p>}

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setModalOpen(false)}
                className="flex-1 text-base font-medium px-4 py-3 border-2 border-[#E8E8E8] rounded-lg hover:border-[#0A0A0A] transition-colors"
              >
                Отмена
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting || !canSubmit}
                className="flex-1 text-base font-medium px-4 py-3 bg-[#0A0A0A] text-white rounded-lg hover:bg-[#2A2A2A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting
                  ? 'Создаём…'
                  : target === 'category'
                    ? 'Запустить на категорию'
                    : `Запустить ${selectedIds.length > 1 ? `на ${selectedIds.length} товаров` : ''}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
