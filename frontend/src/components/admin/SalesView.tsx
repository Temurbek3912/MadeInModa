'use client'
import { useState } from 'react'
import { useSalesRecords, useRecordSale } from '@/hooks/useSalesRecords'
import { useAdminProducts } from '@/hooks/useProducts'
import { useEmployees } from '@/hooks/useEmployees'
import { useStores } from '@/hooks/useStores'
import { SalesRecordService } from '@/core/services'
import { resolveProductTranslation, DEFAULT_LOCALE } from '@/core/domain'
import { SkeletonRows } from './Skeleton'

export default function SalesView() {
  const { data: sales, isLoading, refetch } = useSalesRecords()
  const { recordSale } = useRecordSale()
  const { data: products } = useAdminProducts()
  const { data: employees } = useEmployees()
  const { data: stores } = useStores(DEFAULT_LOCALE)

  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ productId: '', variantId: '', qty: '1', storeId: '', employeeId: '' })
  // 2026-08-11: раньше единственным способом выбрать товар был нативный
  // <select> со ВСЕМИ активными товарами подряд — при большом каталоге
  // продавцу приходилось прокручивать огромный список, чтобы найти нужную
  // вещь. Теперь — поиск по названию/бренду с живым списком совпадений;
  // сам <select> остаётся только для шага 2 (размер/цвет — там вариантов
  // у одного товара обычно немного, скроллить нечего).
  const [productQuery, setProductQuery] = useState('')
  const [productPickerOpen, setProductPickerOpen] = useState(false)

  const activeProducts = products?.filter(p => p.status === 'active') ?? []
  const sellers = employees?.filter(e => e.isActive && ['seller', 'manager'].includes(e.role)) ?? []
  const selectedProduct = activeProducts.find(p => p.id === form.productId)
  const availableVariants = selectedProduct?.variants.filter(v => v.isActive && v.stock > 0) ?? []
  const selectedVariant = availableVariants.find(v => v.id === form.variantId)

  const normalizedQuery = productQuery.trim().toLowerCase()
  const matchingProducts = normalizedQuery.length === 0
    ? []
    : activeProducts
        .filter(p => {
          const name = resolveProductTranslation(p, DEFAULT_LOCALE, DEFAULT_LOCALE).name
          return name.toLowerCase().includes(normalizedQuery) || p.brand.toLowerCase().includes(normalizedQuery)
        })
        // Ограничение списка — продавцу нужно быстро найти конкретную вещь,
        // а не пролистать весь совпадающий хвост; 20 результатов с лихвой
        // хватает, чтобы уточнить запрос (добавить слово), если товар не виден сразу.
        .slice(0, 20)

  const totalToday = sales ? SalesRecordService.totalForToday(sales) : 0
  const countToday = sales ? SalesRecordService.countForToday(sales) : 0

  function openModal() {
    setForm({ productId: '', variantId: '', qty: '1', storeId: stores?.[0]?.id ?? '', employeeId: '' })
    setProductQuery('')
    setProductPickerOpen(false)
    setModalOpen(true)
  }

  function selectProduct(productId: string) {
    setForm(p => ({ ...p, productId, variantId: '' }))
    setProductPickerOpen(false)
  }

  function clearSelectedProduct() {
    setForm(p => ({ ...p, productId: '', variantId: '' }))
    setProductQuery('')
    setProductPickerOpen(true)
  }

  async function handleRecord() {
    if (!selectedProduct || !selectedVariant || !form.storeId || !form.employeeId) return
    const employee = employees?.find(e => e.id === form.employeeId)
    const store = stores?.find(s => s.id === form.storeId)
    if (!employee || !store) return

    await recordSale({
      productId: selectedProduct.id,
      variantId: selectedVariant.id,
      productNameSnapshot: resolveProductTranslation(selectedProduct, DEFAULT_LOCALE, DEFAULT_LOCALE).name,
      size: selectedVariant.size,
      colorName: selectedVariant.colorName,
      quantity: Number(form.qty) || 1,
      unitPrice: selectedVariant.price,
      storeId: store.id,
      storeNameSnapshot: store.name,
      employeeId: employee.id,
      employeeNameSnapshot: employee.fullName,
    })

    setModalOpen(false)
    refetch()
  }

  return (
    <div className="space-y-4">

      {/* Большая кнопка действия + крупная статистика дня */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          onClick={openModal}
          className="sm:order-3 flex items-center justify-center gap-3 bg-[#0A0A0A] text-white rounded-lg p-5 hover:opacity-90 transition-opacity"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <span className="text-lg font-semibold">Записать продажу</span>
        </button>

        <div className="bg-white border border-[#E8E8E8] rounded-lg p-5">
          <p className="text-sm text-[#767676] mb-2">Продано сегодня</p>
          <p className="text-2xl font-bold text-[#0A0A0A]">{totalToday.toLocaleString('ru-RU')}</p>
          <p className="text-sm text-[#767676] mt-0.5">сум</p>
        </div>
        <div className="bg-white border border-[#E8E8E8] rounded-lg p-5">
          <p className="text-sm text-[#767676] mb-2">Чеков сегодня</p>
          <p className="text-2xl font-bold text-[#0A0A0A]">{countToday}</p>
        </div>
      </div>

      {/* Журнал продаж — карточки вместо таблицы */}
      <div className="bg-white border border-[#E8E8E8] rounded-lg">
        <div className="px-5 py-4 border-b border-[#E8E8E8]">
          <h3 className="text-base font-semibold text-[#0A0A0A]">Журнал продаж</h3>
        </div>
        {isLoading ? (
          <div className="p-5"><SkeletonRows count={4} /></div>
        ) : !sales || sales.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base text-[#767676]">Продаж пока нет</p>
            <p className="text-sm text-[#767676] mt-1">Нажмите «Записать продажу» выше, когда продадите товар в магазине</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E8E8E8]">
            {sales.map(sale => (
              <div key={sale.id} className="px-5 py-4 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <p className="text-base font-medium text-[#0A0A0A]">{sale.productNameSnapshot}</p>
                  <p className="text-sm text-[#767676]">
                    {sale.size} · {sale.colorName} · ×{sale.quantity} · {sale.storeNameSnapshot} · {sale.employeeNameSnapshot}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-base font-semibold text-[#0A0A0A]">{(sale.unitPrice * sale.quantity).toLocaleString('ru-RU')}</p>
                  <p className="text-sm text-[#767676]">
                    {new Date(sale.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/50" onClick={() => setModalOpen(false)}>
          <div className="bg-white w-full sm:max-w-md h-[95vh] sm:h-auto sm:max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-lg" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-[#E8E8E8] px-5 sm:px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#0A0A0A]">Записать продажу</h2>
              <button onClick={() => setModalOpen(false)} className="w-9 h-9 flex items-center justify-center text-[#767676] hover:text-[#0A0A0A]">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-5">
              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">1. Какой товар?</label>
                {selectedProduct ? (
                  <div className="flex items-center justify-between gap-3 px-4 py-3 border-2 border-[#0A0A0A] rounded-lg bg-[#FAFAFA]">
                    <div className="min-w-0">
                      <p className="text-base font-medium text-[#0A0A0A] truncate">
                        {resolveProductTranslation(selectedProduct, DEFAULT_LOCALE, DEFAULT_LOCALE).name}
                      </p>
                      <p className="text-sm text-[#767676]">{selectedProduct.basePrice.toLocaleString('ru-RU')} сум</p>
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedProduct}
                      className="flex-shrink-0 text-sm font-medium text-[#767676] underline underline-offset-2 hover:text-[#0A0A0A]"
                    >
                      Изменить
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="text"
                      value={productQuery}
                      onChange={e => { setProductQuery(e.target.value); setProductPickerOpen(true) }}
                      onFocus={() => setProductPickerOpen(true)}
                      placeholder="Начните вводить название или бренд..."
                      autoFocus
                      className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                    />
                    {productPickerOpen && normalizedQuery.length > 0 && (
                      <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-white border-2 border-[#E8E8E8] rounded-lg shadow-lg max-h-64 overflow-y-auto">
                        {matchingProducts.length === 0 ? (
                          <p className="px-4 py-3 text-sm text-[#767676]">Ничего не найдено — попробуйте другое слово</p>
                        ) : (
                          matchingProducts.map(p => {
                            const name = resolveProductTranslation(p, DEFAULT_LOCALE, DEFAULT_LOCALE).name
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => selectProduct(p.id)}
                                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FAFAFA] border-b border-[#F0F0F0] last:border-b-0"
                              >
                                <span className="min-w-0 truncate">
                                  <span className="text-base text-[#0A0A0A]">{name}</span>
                                  <span className="text-sm text-[#767676]"> · {p.brand}</span>
                                </span>
                                <span className="flex-shrink-0 text-sm text-[#767676]">{p.basePrice.toLocaleString('ru-RU')} сум</span>
                              </button>
                            )
                          })
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {selectedProduct && (
                <div>
                  <label className="block text-base font-semibold text-[#0A0A0A] mb-2">2. Размер и цвет?</label>
                  <select
                    value={form.variantId}
                    onChange={e => setForm(p => ({ ...p, variantId: e.target.value }))}
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                  >
                    <option value="">Выберите вариант</option>
                    {availableVariants.map(v => (
                      <option key={v.id} value={v.id}>{v.size} · {v.colorName} (остаток {v.stock})</option>
                    ))}
                  </select>
                </div>
              )}

              {selectedVariant && (
                <div>
                  <label className="block text-base font-semibold text-[#0A0A0A] mb-2">3. Сколько штук?</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={selectedVariant.stock}
                    value={form.qty}
                    onChange={e => setForm(p => ({ ...p, qty: e.target.value }))}
                    className="w-full sm:w-32 text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">4. Какой магазин?</label>
                <select
                  value={form.storeId}
                  onChange={e => setForm(p => ({ ...p, storeId: e.target.value }))}
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                >
                  <option value="">Выберите магазин</option>
                  {stores?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2">5. Кто продал?</label>
                <select
                  value={form.employeeId}
                  onChange={e => setForm(p => ({ ...p, employeeId: e.target.value }))}
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none"
                >
                  <option value="">Выберите сотрудника</option>
                  {sellers.map(e => <option key={e.id} value={e.id}>{e.fullName}</option>)}
                </select>
              </div>
            </div>
            <div className="sticky bottom-0 bg-white border-t border-[#E8E8E8] px-5 sm:px-6 py-4 flex flex-col sm:flex-row gap-3">
              <button onClick={() => setModalOpen(false)} className="order-2 sm:order-1 text-base px-5 py-3 border-2 border-[#E8E8E8] rounded-lg hover:border-[#0A0A0A] transition-colors">Отмена</button>
              <button
                onClick={handleRecord}
                disabled={!selectedVariant || !form.storeId || !form.employeeId}
                className="order-1 sm:order-2 flex-1 text-base font-semibold bg-[#0A0A0A] text-white rounded-lg px-6 py-3.5 hover:opacity-85 transition-opacity disabled:opacity-40"
              >
                Записать продажу
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
