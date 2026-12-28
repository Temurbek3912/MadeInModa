'use client'
import { useState } from 'react'

export interface VariantDraft {
  size: string
  colorName: string
  colorHex: string
  price: string
  compareAtPrice: string
  stock: string
}

interface Props {
  variants: VariantDraft[]
  onChange: (variants: VariantDraft[]) => void
  basePrice: string
}

const SIZE_PRESETS: Record<string, string[]> = {
  clothing: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  jeans:    ['26', '27', '28', '29', '30', '32', '34'],
  shoes:    ['36', '37', '38', '39', '40', '41'],
  onesize:  ['ONE SIZE'],
}

const COLOR_PRESETS = [
  { name: 'Чёрный', hex: '#1A1A1A' },
  { name: 'Белый', hex: '#F5F5F5' },
  { name: 'Бежевый', hex: '#D4B896' },
  { name: 'Розовый', hex: '#F0A0B8' },
  { name: 'Красный', hex: '#C8304A' },
  { name: 'Синий', hex: '#3050A0' },
  { name: 'Зелёный', hex: '#406840' },
  { name: 'Жёлтый', hex: '#D4C040' },
]

/**
 * Сетка размер × цвет, как в Zara: выбираешь размер M и цвет Чёрный →
 * получаешь ОДНУ карточку с собственным остатком/ценой. Несколько
 * одинаковых размеров поддерживаются естественно — M-чёрный и M-белый —
 * два полноправных варианта, никакого конфликта. Карточки вместо таблицы —
 * без горизонтального скролла на телефоне.
 */
export default function VariantMatrixEditor({ variants, onChange, basePrice }: Props) {
  const [sizePreset, setSizePreset] = useState<keyof typeof SIZE_PRESETS>('clothing')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerSize, setPickerSize] = useState<string | null>(null)
  const [pickerColor, setPickerColor] = useState<{ name: string; hex: string } | null>(null)
  const [customColorName, setCustomColorName] = useState('')
  const [customColorHex, setCustomColorHex] = useState('#888888')

  function variantExists(size: string, colorName: string): boolean {
    return variants.some(v => v.size === size && v.colorName === colorName)
  }

  function addVariant(size: string, colorName: string, colorHex: string) {
    if (variantExists(size, colorName)) return
    onChange([...variants, { size, colorName, colorHex, price: basePrice, compareAtPrice: '', stock: '0' }])
    setPickerOpen(false)
    setPickerSize(null)
    setPickerColor(null)
    setCustomColorName('')
  }

  function removeVariant(index: number) {
    onChange(variants.filter((_, i) => i !== index))
  }

  function updateVariant(index: number, field: keyof VariantDraft, value: string) {
    onChange(variants.map((v, i) => i === index ? { ...v, [field]: value } : v))
  }

  function handleAddFromPicker() {
    if (!pickerSize) return
    if (pickerColor) addVariant(pickerSize, pickerColor.name, pickerColor.hex)
    else if (customColorName.trim()) addVariant(pickerSize, customColorName.trim(), customColorHex)
  }

  return (
    <div className="space-y-4">

      {/* Карточки существующих вариантов — без таблицы, без горизонтального скролла */}
      {variants.length > 0 && (
        <div className="space-y-2.5">
          {variants.map((v, i) => {
            const stockNum = Number(v.stock) || 0
            return (
              <div key={`${v.size}-${v.colorName}`} className="border-2 border-[#E8E8E8] rounded-lg p-3.5">
                <div className="flex items-center gap-3 mb-3">
                  <span className="w-6 h-6 rounded-full border border-[#DDD] flex-shrink-0" style={{ background: v.colorHex }} />
                  <span className="text-base font-semibold text-[#0A0A0A]">{v.size}</span>
                  <span className="text-sm text-[#767676] flex-1">{v.colorName}</span>
                  <button
                    type="button"
                    onClick={() => removeVariant(i)}
                    className="text-sm text-red-500 hover:text-red-700 px-2 py-1"
                  >
                    Удалить
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs text-[#767676] mb-1">Цена</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={v.price}
                      onChange={e => updateVariant(i, 'price', e.target.value)}
                      className="w-full text-sm border-2 border-[#E8E8E8] rounded-md px-2.5 py-2 focus:border-[#0A0A0A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#767676] mb-1">До скидки</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={v.compareAtPrice}
                      onChange={e => updateVariant(i, 'compareAtPrice', e.target.value)}
                      placeholder="—"
                      className="w-full text-sm border-2 border-[#E8E8E8] rounded-md px-2.5 py-2 focus:border-[#0A0A0A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#767676] mb-1">Остаток</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={v.stock}
                      onChange={e => updateVariant(i, 'stock', e.target.value)}
                      className={`w-full text-sm border-2 rounded-md px-2.5 py-2 focus:outline-none ${
                        stockNum === 0 ? 'border-red-300 text-red-600' : 'border-[#E8E8E8] focus:border-[#0A0A0A]'
                      }`}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Кнопка открытия конструктора нового варианта */}
      {!pickerOpen ? (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-[#E8E8E8] rounded-lg py-4 text-base font-medium text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#FAFAFA] transition-colors"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Добавить размер и цвет
        </button>
      ) : (
        <div className="border-2 border-[#0A0A0A] rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-base font-semibold text-[#0A0A0A]">Новый вариант</p>
            <select
              value={sizePreset}
              onChange={e => { setSizePreset(e.target.value as keyof typeof SIZE_PRESETS); setPickerSize(null) }}
              className="text-sm border-2 border-[#E8E8E8] rounded-md px-2.5 py-1.5 focus:outline-none"
            >
              <option value="clothing">Одежда (XS–XXL)</option>
              <option value="jeans">Джинсы (26–34)</option>
              <option value="shoes">Обувь (36–41)</option>
              <option value="onesize">Один размер</option>
            </select>
          </div>

          <p className="text-sm text-[#767676] mb-2">Шаг 1 — выберите размер</p>
          <div className="flex flex-wrap gap-2 mb-4">
            {SIZE_PRESETS[sizePreset].map(size => (
              <button
                key={size}
                type="button"
                onClick={() => setPickerSize(size)}
                className={`min-w-[56px] px-4 py-2.5 text-base font-medium rounded-md border-2 transition-all
                  ${pickerSize === size ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'border-[#E8E8E8] hover:border-[#0A0A0A]'}`}
              >
                {size}
              </button>
            ))}
          </div>

          {pickerSize && (
            <div className="pt-3 border-t border-[#E8E8E8]">
              <p className="text-sm text-[#767676] mb-2">Шаг 2 — выберите цвет для размера «{pickerSize}»</p>
              <div className="flex flex-wrap gap-2.5 mb-4">
                {COLOR_PRESETS.map(c => {
                  const exists = variantExists(pickerSize, c.name)
                  return (
                    <button
                      key={c.name}
                      type="button"
                      disabled={exists}
                      onClick={() => { setPickerColor(c); setCustomColorName('') }}
                      title={exists ? 'Уже добавлен' : c.name}
                      className={`relative w-11 h-11 rounded-full border-2 transition-all
                        ${pickerColor?.name === c.name ? 'border-[#0A0A0A] scale-110' : 'border-transparent hover:border-[#767676]'}
                        ${exists ? 'opacity-30 cursor-not-allowed' : ''}`}
                      style={{ background: c.hex }}
                    />
                  )
                })}
              </div>

              <div className="flex items-center gap-2 mb-4">
                <input
                  type="text"
                  value={customColorName}
                  onChange={e => { setCustomColorName(e.target.value); setPickerColor(null) }}
                  placeholder="Свой цвет (например, Изумрудный)"
                  className="flex-1 text-base border-2 border-[#E8E8E8] rounded-md px-3 py-2.5 focus:border-[#0A0A0A] focus:outline-none"
                />
                <input
                  type="color"
                  value={customColorHex}
                  onChange={e => setCustomColorHex(e.target.value)}
                  className="w-11 h-11 border-2 border-[#E8E8E8] rounded-md cursor-pointer flex-shrink-0"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleAddFromPicker}
                  disabled={!pickerColor && !customColorName.trim()}
                  className="flex-1 text-base font-semibold bg-[#0A0A0A] text-white rounded-lg py-3 hover:opacity-85 transition-opacity disabled:opacity-30"
                >
                  Добавить
                </button>
                <button
                  type="button"
                  onClick={() => { setPickerOpen(false); setPickerSize(null); setPickerColor(null) }}
                  className="px-5 text-base border-2 border-[#E8E8E8] rounded-lg hover:border-[#0A0A0A] transition-colors"
                >
                  Отмена
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {variants.length === 0 && (
        <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-4 py-3 border border-amber-200">
          ⚠ Добавьте хотя бы один вариант (размер + цвет) — без этого товар нельзя сохранить.
        </p>
      )}
    </div>
  )
}
