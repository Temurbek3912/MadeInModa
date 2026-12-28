'use client'
import { useState, useMemo, useEffect } from 'react'
import { useAdminProducts, useDeleteProduct, useDuplicateProduct, useAdjustVariantStock } from '@/hooks/useProducts'
import { useAdminCategories } from '@/hooks/useCategories'
import { resolveProductTranslation, DEFAULT_LOCALE } from '@/core/domain'
import ProductFormModal from './ProductFormModal'
import ProductTile from './ProductTile'
import { SkeletonRows } from './Skeleton'
import type { Product } from '@/core/domain'

export default function ProductsView() {
  const { data: products, isLoading, refetch } = useAdminProducts()
  const { data: categories } = useAdminCategories()
  const { deleteProduct } = useDeleteProduct()
  const { duplicateProduct } = useDuplicateProduct()
  const { adjustStock } = useAdjustVariantStock()

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [modalProduct, setModalProduct] = useState<Product | null | undefined>(undefined)
  const [toast, setToast] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (!products) return []
    return products.filter(p => {
      const name = resolveProductTranslation(p, DEFAULT_LOCALE, DEFAULT_LOCALE).name
      if (search && !name.toLowerCase().includes(search.toLowerCase()) && !p.brand.toLowerCase().includes(search.toLowerCase())) return false
      if (categoryFilter && p.categoryId !== categoryFilter) return false
      if (statusFilter && p.status !== statusFilter) return false
      return true
    })
  }, [products, search, categoryFilter, statusFilter])

  // 2026-08-04: список рендерился целиком — при небольшом каталоге незаметно,
  // при росте до сотен товаров превращается в бесконечную прокрутку.
  // Сам fetch (useAdminProducts → findAll()) уже корректно постранично
  // тянет с backend — здесь только про то, что рендерится за один раз.
  const PAGE_SIZE = 24
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  useEffect(() => setVisibleCount(PAGE_SIZE), [search, categoryFilter, statusFilter])
  const visible = filtered.slice(0, visibleCount)

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  function toggleSelect(id: string) {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  async function handleDuplicate(product: Product) {
    await duplicateProduct(product.id)
    showToast('Товар скопирован как черновик')
    refetch()
  }

  async function handleDelete(id: string) {
    await deleteProduct(id)
    showToast('Товар удалён')
    refetch()
  }

  async function handleBulkDelete() {
    for (const id of selected) await deleteProduct(id)
    showToast(`${selected.length} товаров удалено`)
    setSelected([])
    refetch()
  }

  function handleSaved() {
    const wasEdit = !!modalProduct
    setModalProduct(undefined)
    showToast(wasEdit ? 'Изменения сохранены' : 'Товар успешно создан')
    refetch()
  }

  async function handleAdjustStock(product: Product, variantId: string, newStock: number) {
    await adjustStock(product.id, variantId, newStock)
    refetch()
  }

  function categoryName(categoryId: string): string {
    const cat = categories?.find(c => c.id === categoryId)
    if (!cat) return ''
    return cat.translations.find(t => t.locale === DEFAULT_LOCALE)?.fields.name ?? cat.translations[0]?.fields.name ?? ''
  }

  if (isLoading) {
    return <SkeletonRows count={6} />
  }

  return (
    <div className="space-y-4">

      {toast && (
        <div className="fixed top-6 right-6 z-[200] bg-[#0A0A0A] text-white text-sm px-5 py-3.5 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
          {toast}
        </div>
      )}

      {/* Big, simple toolbar */}
      <div className="bg-white border border-[#E8E8E8] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#999]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Поиск товара по названию или бренду..."
              className="w-full pl-11 pr-4 py-3 text-base border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
            />
          </div>

          <button
            onClick={() => setModalProduct(null)}
            className="flex items-center justify-center gap-2 bg-[#0A0A0A] text-white px-6 py-3 rounded-lg text-base font-medium hover:opacity-85 transition-opacity"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Добавить товар
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="text-sm border-2 border-[#E8E8E8] rounded-lg px-3 py-2.5 focus:outline-none focus:border-[#0A0A0A]"
          >
            <option value="">Все категории</option>
            {categories?.map(c => (
              <option key={c.id} value={c.id}>
                {c.translations.find(t => t.locale === DEFAULT_LOCALE)?.fields.name ?? c.translations[0]?.fields.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="text-sm border-2 border-[#E8E8E8] rounded-lg px-3 py-2.5 focus:outline-none focus:border-[#0A0A0A]"
          >
            <option value="">Все статусы</option>
            <option value="active">Опубликован</option>
            <option value="draft">Черновик</option>
            <option value="archived">В архиве</option>
          </select>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="bg-[#0A0A0A] text-white px-5 py-3.5 rounded-lg flex items-center justify-between">
          <span className="text-sm font-medium">{selected.length} товаров выбрано</span>
          <div className="flex gap-2">
            <button onClick={handleBulkDelete} className="text-sm px-4 py-2 rounded-md border border-red-400/50 text-red-300 hover:bg-red-500/10 transition-colors">
              Удалить выбранные
            </button>
            <button onClick={() => setSelected([])} className="text-sm px-4 py-2 rounded-md text-white/60 hover:text-white transition-colors">
              Снять выбор
            </button>
          </div>
        </div>
      )}

      {/* Product tiles — large cards, all variants & stock always visible */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E8E8E8] rounded-lg p-16 text-center">
          <p className="text-base text-[#767676]">Товары не найдены</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map(p => (
            <ProductTile
              key={p.id}
              product={p}
              categoryName={categoryName(p.categoryId)}
              selected={selected.includes(p.id)}
              onToggleSelect={() => toggleSelect(p.id)}
              onEdit={() => setModalProduct(p)}
              onDuplicate={() => handleDuplicate(p)}
              onDelete={() => handleDelete(p.id)}
              onAdjustStock={(variantId, newStock) => handleAdjustStock(p, variantId, newStock)}
            />
          ))}
        </div>
      )}

      <div className="text-center space-y-3">
        <p className="text-sm text-[#767676]">Показано {visible.length} из {filtered.length} товаров</p>
        {visible.length < filtered.length && (
          <button
            onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
            className="text-sm font-medium border-2 border-[#E8E8E8] rounded-lg px-6 py-2.5 hover:border-[#0A0A0A] transition-colors"
          >
            Показать ещё
          </button>
        )}
      </div>

      {modalProduct !== undefined && (
        <ProductFormModal
          product={modalProduct}
          onClose={() => setModalProduct(undefined)}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}
