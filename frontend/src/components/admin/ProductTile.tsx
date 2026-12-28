'use client'
import { useState } from 'react'
import SafeImage from '@/components/ui/SafeImage'
import { resolveProductTranslation, DEFAULT_LOCALE, getTotalStock } from '@/core/domain'
import type { Product } from '@/core/domain'
import StockStepper from './StockStepper'

interface Props {
  product: Product
  categoryName: string
  selected: boolean
  onToggleSelect: () => void
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
  onAdjustStock: (variantId: string, newStock: number) => void
}

const STATUS_LABELS: Record<Product['status'], string> = {
  active: 'Опубликован',
  draft: 'Черновик',
  archived: 'В архиве',
}

const STATUS_COLORS: Record<Product['status'], string> = {
  active: 'bg-green-100 text-green-700',
  draft: 'bg-gray-100 text-gray-600',
  archived: 'bg-red-50 text-red-500',
}

export default function ProductTile({
  product, categoryName, selected, onToggleSelect, onEdit, onDuplicate, onDelete, onAdjustStock,
}: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const name = resolveProductTranslation(product, DEFAULT_LOCALE, DEFAULT_LOCALE).name
  const totalStock = getTotalStock(product)
  const primaryImage = product.images[0]?.url

  return (
    <div className={`bg-white border-2 rounded-lg overflow-hidden transition-colors ${selected ? 'border-[#0A0A0A]' : 'border-[#E8E8E8]'}`}>

      {/* Header: image + basic info + big action buttons */}
      <div className="flex gap-4 p-4">
        <label className="flex items-start pt-1">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelect}
            className="w-5 h-5 cursor-pointer"
          />
        </label>

        <button onClick={onEdit} className="relative w-24 h-28 bg-[#F0F0F0] flex-shrink-0 overflow-hidden rounded-md">
          <SafeImage src={primaryImage} alt={name} fill sizes="96px" className="object-cover" fallbackLabel="Нет фото" />
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <button onClick={onEdit} className="text-left">
              <h3 className="text-base font-semibold text-[#0A0A0A] hover:underline leading-snug">{name}</h3>
            </button>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full flex-shrink-0 ${STATUS_COLORS[product.status]}`}>
              {STATUS_LABELS[product.status]}
            </span>
          </div>
          <p className="text-sm text-[#767676] mb-2">{product.brand} · {categoryName}</p>

          <div className="flex items-center gap-3 text-sm">
            <span className="font-semibold text-[#0A0A0A]">{product.basePrice.toLocaleString('ru-RU')} сум</span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${totalStock === 0 ? 'bg-red-100 text-red-600' : totalStock <= 5 ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
              Всего: {totalStock} шт.
            </span>
            {product.isNew && <span className="text-xs font-medium bg-[#0A0A0A] text-white px-2 py-0.5 rounded-full">NEW</span>}
          </div>
        </div>
      </div>

      {/* Big action buttons — large touch targets, no tiny text links */}
      <div className="grid grid-cols-3 border-t border-[#E8E8E8]">
        <button
          onClick={onEdit}
          className="flex items-center justify-center gap-2 py-3.5 text-sm font-medium text-[#0A0A0A] hover:bg-[#F7F7F7] transition-colors border-r border-[#E8E8E8]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 113 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          Изменить
        </button>
        <button
          onClick={onDuplicate}
          className="flex items-center justify-center gap-2 py-3.5 text-sm font-medium text-[#0A0A0A] hover:bg-[#F7F7F7] transition-colors border-r border-[#E8E8E8]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          Копия
        </button>
        {confirmDelete ? (
          <div className="flex items-center justify-center gap-2 py-2 px-2">
            <button onClick={onDelete} className="flex-1 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors">Удалить</button>
            <button onClick={() => setConfirmDelete(false)} className="flex-1 py-2 text-sm font-medium text-[#767676] border border-[#E8E8E8] rounded-md">Нет</button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmDelete(true)}
            className="flex items-center justify-center gap-2 py-3.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
            Удалить
          </button>
        )}
      </div>

      {/* All size×color variants always visible with inline stock editing */}
      <div className="bg-[#FAFAFA] border-t border-[#E8E8E8] p-4">
        <p className="text-xs font-medium tracking-wide uppercase text-[#767676] mb-3">
          Размеры и цвета · остаток на складе
        </p>
        <div className="space-y-2">
          {product.variants.map(variant => (
            <div key={variant.id} className="flex items-center justify-between gap-3 bg-white rounded-md px-3 py-2 border border-[#EEEEEE]">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-5 h-5 rounded-full border border-[#DDD] flex-shrink-0" style={{ background: variant.colorHex }} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0A0A0A]">{variant.size}</p>
                  <p className="text-xs text-[#767676] truncate">{variant.colorName}</p>
                </div>
              </div>
              <StockStepper
                value={variant.stock}
                onChange={(newStock) => onAdjustStock(variant.id, newStock)}
              />
            </div>
          ))}
          {product.variants.length === 0 && (
            <p className="text-sm text-[#999] italic py-2">Нет вариантов — добавьте размер и цвет в редактировании товара</p>
          )}
        </div>
      </div>
    </div>
  )
}
