'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Holiday } from '@/core/domain'
import type { HolidayUpdateInput } from '@/core/repositories/interfaces'
import { MONTHS_NOM, MOVABLE_HOLIDAY_KEYS, daysInMonth, formatHolidayDates } from '@/lib/decor/holidayDates'

const FIELD = 'w-full text-base px-3 py-2.5 border-2 border-[#E8E8E8] rounded-lg bg-white text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none'

function DateRow({ label, day, month, onDay, onMonth }: {
  label: string
  day: number
  month: number
  onDay: (d: number) => void
  onMonth: (m: number) => void
}) {
  const max = daysInMonth(month)
  return (
    <fieldset>
      <legend className="text-sm text-[#707070] mb-1.5">{label}</legend>
      <div className="flex gap-2">
        <select aria-label={`${label}: число`} value={day} onChange={e => onDay(Number(e.target.value))} className={`${FIELD} w-24`}>
          {Array.from({ length: max }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select aria-label={`${label}: месяц`} value={month} onChange={e => onMonth(Number(e.target.value))} className={FIELD}>
          {MONTHS_NOM.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
      </div>
    </fieldset>
  )
}

/**
 * Изменение праздника. Добавить новый или удалить существующий нельзя (решение
 * владельца, 25.10.2026) — поэтому здесь нет поля «ключ»: за ключом закреплён
 * набор оформления (ёлка, олени, мечеть и т.д.), а набор менять нельзя.
 */
export default function HolidayEditModal({ holiday, isSubmitting, error, onSave, onClose }: {
  holiday: Holiday
  isSubmitting: boolean
  error: string | null
  onSave: (input: HolidayUpdateInput) => Promise<boolean>
  onClose: () => void
}) {
  const [name, setName] = useState(holiday.name)
  const [sd, setSd] = useState(holiday.startDay)
  const [sm, setSm] = useState(holiday.startMonth)
  const [ed, setEd] = useState(holiday.endDay)
  const [em, setEm] = useState(holiday.endMonth)
  const [isActive, setIsActive] = useState(holiday.isActive)
  const [music, setMusic] = useState(holiday.musicUrl ?? '')
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    nameRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Число не должно оказаться больше, чем дней в выбранном месяце (30 февраля сервер не примет).
  function changeMonth(which: 'start' | 'end', m: number) {
    if (which === 'start') { setSm(m); setSd(d => Math.min(d, daysInMonth(m))) }
    else { setEm(m); setEd(d => Math.min(d, daysInMonth(m))) }
  }

  const movable = MOVABLE_HOLIDAY_KEYS.includes(holiday.key)
  const canSave = name.trim().length > 0 && !isSubmitting

  async function submit() {
    if (!canSave) return
    const ok = await onSave({
      name: name.trim(),
      startMonth: sm, startDay: sd, endMonth: em, endDay: ed,
      isActive,
      musicUrl: music.trim() || null,
    })
    if (ok) onClose()
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="holiday-edit-title"
        className="bg-white rounded-xl w-full max-w-md max-h-[92vh] overflow-y-auto p-6 space-y-5"
        onClick={e => e.stopPropagation()}
      >
        <div>
          <h3 id="holiday-edit-title" className="font-serif text-2xl font-normal text-[#0A0A0A]">Изменить праздник</h3>
          <p className="text-sm text-[#707070] mt-1">Оформление праздника менять не нужно — оно уже закреплено за ним. Здесь — название, даты, музыка и включён ли он.</p>
        </div>

        <label className="block">
          <span className="block text-sm text-[#707070] mb-1.5">Название</span>
          <input ref={nameRef} value={name} onChange={e => setName(e.target.value)} maxLength={120} className={FIELD} />
        </label>

        <div className="space-y-3">
          <DateRow label="Начало" day={sd} month={sm} onDay={setSd} onMonth={m => changeMonth('start', m)} />
          <DateRow label="Конец" day={ed} month={em} onDay={setEd} onMonth={m => changeMonth('end', m)} />
          <p className="text-sm text-[#707070]">
            На сайте: {formatHolidayDates({ startMonth: sm, startDay: sd, endMonth: em, endDay: ed })}.
            Оформление включится само примерно за 7 дней до начала.
          </p>
          {movable && (
            <p className="text-sm text-[#7A3348] bg-[#FBEFF2] rounded-lg px-3 py-2">
              Этот праздник каждый год в другой день (лунный календарь) — сверяйте даты в начале года.
            </p>
          )}
        </div>

        <label className="block">
          <span className="block text-sm text-[#707070] mb-1.5">Музыка (ссылка на файл, необязательно)</span>
          <input value={music} onChange={e => setMusic(e.target.value)} placeholder="https://…/track.mp3" className={FIELD} inputMode="url" />
        </label>

        <div className="flex items-center justify-between gap-4 py-1">
          <div>
            <p className="text-base text-[#0A0A0A]">Показывать на сайте</p>
            <p className="text-sm text-[#707070]">Если выключить, праздник не включится даже в свои даты.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            aria-label="Показывать праздник на сайте"
            onClick={() => setIsActive(v => !v)}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${isActive ? 'bg-[#0A0A0A]' : 'bg-[#C8C8C8]'}`}
          >
            <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${isActive ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
        </div>

        {error && <p role="alert" className="text-sm text-[var(--rose-text)]">{error}</p>}

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 text-base font-medium px-4 py-3 border-2 border-[#E8E8E8] rounded-lg hover:border-[#0A0A0A] transition-colors">
            Отмена
          </button>
          <button
            onClick={submit}
            disabled={!canSave}
            className="flex-1 text-base font-medium px-4 py-3 bg-[#0A0A0A] text-white rounded-lg hover:bg-[#2A2A2A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Сохраняем…' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
