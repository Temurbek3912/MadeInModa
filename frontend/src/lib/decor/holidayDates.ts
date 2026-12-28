/** Даты праздников для админки: «8 марта», «9–10 мая», «31 декабря – 1 января». */
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
export const MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']

/** Сколько дней в месяце (февраль — 29: год не известен, а 29 февраля бывает). */
export function daysInMonth(month: number): number {
  return [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31
}

export function formatHolidayDates(h: { startMonth: number; startDay: number; endMonth: number; endDay: number }): string {
  const a = `${h.startDay} ${MONTHS_GEN[h.startMonth - 1]}`
  if (h.startMonth === h.endMonth && h.startDay === h.endDay) return a
  if (h.startMonth === h.endMonth) return `${h.startDay}–${h.endDay} ${MONTHS_GEN[h.endMonth - 1]}`
  return `${a} – ${h.endDay} ${MONTHS_GEN[h.endMonth - 1]}`
}

/** Праздники, дата которых каждый год другая (лунный календарь) — владельцу напоминаем сверять. */
export const MOVABLE_HOLIDAY_KEYS = ['roza_hayit', 'qurbon_hayit']
