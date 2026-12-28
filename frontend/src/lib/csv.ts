'use client'

/**
 * 2026-08-04: раньше экспорта в CSV не было нигде в проекте — для
 * бухгалтерии/сверки приходилось бы вручную переписывать данные из
 * интерфейса. Генерируется полностью в браузере, без backend-эндпоинта —
 * данные уже загружены на странице, дополнительный запрос не нужен.
 */
function escapeCsvCell(value: string | number): string {
  const s = String(value)
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes(';')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const lines = [headers, ...rows].map(row => row.map(escapeCsvCell).join(','))
  // \uFEFF (BOM) — без него Excel на Windows часто показывает кириллицу
  // в CSV как нечитаемые символы, хотя сам файл в UTF-8 корректен.
  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
