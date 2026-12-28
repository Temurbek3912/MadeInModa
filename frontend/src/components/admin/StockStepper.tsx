'use client'
import { useState, useEffect } from 'react'

interface Props {
  value: number
  onChange: (newValue: number) => void
  disabled?: boolean
}

/**
 * Большие кнопки для быстрого изменения остатка на складе — без модалок,
 * без открытия формы товара. Рассчитан на сотрудников склада, которые
 * работают и с телефона (пальцем), и с компьютера (мышью).
 */
export default function StockStepper({ value, onChange, disabled = false }: Props) {
  const [manualValue, setManualValue] = useState(value.toString())
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    if (!editing) setManualValue(value.toString())
  }, [value, editing])

  function applyDelta(delta: number) {
    onChange(Math.max(0, value + delta))
  }

  function commitManualValue() {
    const parsed = parseInt(manualValue, 10)
    setEditing(false)
    if (!isNaN(parsed) && parsed >= 0 && parsed !== value) {
      onChange(parsed)
    } else {
      setManualValue(value.toString())
    }
  }

  return (
    <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => applyDelta(-5)}
        disabled={disabled || value < 5}
        title="−5"
        className="w-8 h-8 flex items-center justify-center text-xs font-bold border border-[#E8E8E8] bg-white hover:bg-[#F0F0F0] active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed rounded-sm"
      >
        −5
      </button>
      <button
        type="button"
        onClick={() => applyDelta(-1)}
        disabled={disabled || value < 1}
        title="−1"
        className="w-9 h-9 flex items-center justify-center text-base font-bold border border-[#E8E8E8] bg-white hover:bg-[#F0F0F0] active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed rounded-sm"
      >
        −
      </button>

      <input
        type="text"
        inputMode="numeric"
        value={manualValue}
        disabled={disabled}
        onFocus={() => setEditing(true)}
        onChange={e => setManualValue(e.target.value.replace(/[^0-9]/g, ''))}
        onBlur={commitManualValue}
        onKeyDown={e => { if (e.key === 'Enter') commitManualValue() }}
        className={`w-14 h-9 text-center text-base font-bold border-2 rounded-sm focus:outline-none transition-colors
          ${value === 0 ? 'border-red-300 text-red-600 bg-red-50' : value <= 3 ? 'border-amber-300 text-amber-700 bg-amber-50' : 'border-[#0A0A0A] text-[#0A0A0A] bg-white'}`}
      />

      <button
        type="button"
        onClick={() => applyDelta(1)}
        disabled={disabled}
        title="+1"
        className="w-9 h-9 flex items-center justify-center text-base font-bold border border-[#E8E8E8] bg-white hover:bg-[#F0F0F0] active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed rounded-sm"
      >
        +
      </button>
      <button
        type="button"
        onClick={() => applyDelta(5)}
        disabled={disabled}
        title="+5"
        className="w-8 h-8 flex items-center justify-center text-xs font-bold border border-[#E8E8E8] bg-white hover:bg-[#F0F0F0] active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed rounded-sm"
      >
        +5
      </button>
    </div>
  )
}
