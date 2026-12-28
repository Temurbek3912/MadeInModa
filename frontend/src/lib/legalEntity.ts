import type { Locale } from '@/core/domain'
import raw from './legal-entity.json'

/**
 * 30.10.2026. Реквизиты продавца для «Политики конфиденциальности» и «Публичной оферты».
 *
 * До этого `[ЗАПОЛНИТЬ: …]` было вписано прямо в тексты обеих страниц, на трёх языках —
 * 6 мест русского текста, столько же узбекского и английского, и забыть одно легко. Теперь
 * все значения лежат в `legal-entity.json` (его может править не программист: это просто
 * «поле: значение»), а страницы подставляют их сами.
 *
 * Пока поле пустое, страница показывает ту же пометку `[ЗАПОЛНИТЬ …]`, что и раньше, —
 * то есть пока файл не заполнен, на сайте ничего не меняется. Требования к тексту самих
 * документов (юрист) от этого не отпадают: здесь только подстановка данных.
 */

interface LegalEntity {
  name: string
  taxId: string
  legalAddress: string
  actualAddress: string
  bankDetails: string
  phone: string
  email: string
  documentsUpdatedAt: string
}

const entity: LegalEntity = {
  name: '', taxId: '', legalAddress: '', actualAddress: '', bankDetails: '',
  phone: '', email: '', documentsUpdatedAt: '',
  ...(raw as Partial<LegalEntity>),
}

const v = (s: string) => s.trim()

/** Поля, без которых документы нельзя публиковать (их проверяет и `npm run prelaunch`). */
export const REQUIRED_LEGAL_FIELDS: ReadonlyArray<keyof LegalEntity> = [
  'name', 'taxId', 'legalAddress', 'documentsUpdatedAt',
]

/** Нужен хотя бы один способ связи: телефон или email. */
export function missingLegalFields(): string[] {
  const missing: string[] = REQUIRED_LEGAL_FIELDS.filter(k => !v(entity[k]))
  if (!v(entity.phone) && !v(entity.email)) missing.push('phone|email')
  return missing
}

const LABEL = {
  ru: { taxId: 'ИНН', legal: 'юридический адрес', actual: 'фактический адрес', bank: 'банковские реквизиты', phone: 'тел.', email: 'email' },
  uz: { taxId: 'STIR', legal: 'yuridik manzil', actual: 'haqiqiy manzil', bank: 'bank rekvizitlari', phone: 'tel.', email: 'email' },
  en: { taxId: 'tax ID', legal: 'registered address', actual: 'actual address', bank: 'bank details', phone: 'phone', email: 'email' },
} as const

const PH = {
  ru: {
    entity: '[ЗАПОЛНИТЬ: полное юридическое название, ИНН, юридический адрес]',
    name: '[ЗАПОЛНИТЬ: название]', taxId: '[ЗАПОЛНИТЬ: ИНН]', legal: '[ЗАПОЛНИТЬ: юридический адрес]',
    details: '[ЗАПОЛНИТЬ: полное наименование, ИНН, юридический и фактический адрес, банковские реквизиты, контактный телефон/email]',
    contact: '[ЗАПОЛНИТЬ: email/телефон]', contactOne: '[ЗАПОЛНИТЬ: телефон/email]', date: '[ДАТА]',
  },
  uz: {
    entity: "[TO'LDIRISH: yuridik nomi, STIR, yuridik manzili]",
    name: "[TO'LDIRISH: nomi]", taxId: "[TO'LDIRISH: STIR]", legal: "[TO'LDIRISH: yuridik manzil]",
    details: "[TO'LDIRISH: to'liq nomi, STIR, yuridik va haqiqiy manzil, bank rekvizitlari, aloqa telefoni/email]",
    contact: "[TO'LDIRISH: email/telefon]", contactOne: "[TO'LDIRISH: telefon/email]", date: '[SANA]',
  },
  en: {
    entity: '[FILL IN: legal entity name, tax ID, registered address]',
    name: '[FILL IN: name]', taxId: '[FILL IN: tax ID]', legal: '[FILL IN: registered address]',
    details: '[FILL IN: full legal name, tax ID, registered and actual address, bank details, contact phone/email]',
    contact: '[FILL IN: email/phone]', contactOne: '[FILL IN: phone/email]', date: '[DATE]',
  },
} as const

const UPDATED = { ru: 'Последнее обновление', uz: 'Oxirgi yangilanish', en: 'Last updated' } as const

/** «ООО «…», ИНН …, адрес …» — для первого абзаца обоих документов («Кто мы», «Общие положения»). */
export function legalEntityLine(locale: Locale): string {
  const L = LABEL[locale], P = PH[locale]
  if (!v(entity.name) && !v(entity.taxId) && !v(entity.legalAddress)) return P.entity
  return [
    v(entity.name) || P.name,
    `${L.taxId} ${v(entity.taxId) || P.taxId}`,
    v(entity.legalAddress) || P.legal,
  ].join(', ')
}

/** Раздел «Реквизиты продавца» оферты: всё заполненное, пропущенное обязательное — пометкой. */
export function sellerDetailsText(locale: Locale): string {
  const L = LABEL[locale], P = PH[locale]
  const filled = [entity.name, entity.taxId, entity.legalAddress, entity.actualAddress, entity.bankDetails, entity.phone, entity.email]
  if (!filled.some(x => v(x))) return P.details
  const parts = [
    v(entity.name) || P.name,
    `${L.taxId} ${v(entity.taxId) || P.taxId}`,
    `${L.legal}: ${v(entity.legalAddress) || P.legal}`,
    v(entity.actualAddress) && `${L.actual}: ${v(entity.actualAddress)}`,
    v(entity.bankDetails) && `${L.bank}: ${v(entity.bankDetails)}`,
    v(entity.phone) && `${L.phone} ${v(entity.phone)}`,
    v(entity.email) && `${L.email}: ${v(entity.email)}`,
    !v(entity.phone) && !v(entity.email) && P.contactOne,
  ].filter(Boolean)
  return parts.join('; ')
}

/** Контакт для вопросов о персональных данных (последний раздел политики). */
export function privacyContactText(locale: Locale): string {
  const L = LABEL[locale]
  const parts = [v(entity.email) && `${L.email}: ${v(entity.email)}`, v(entity.phone) && `${L.phone} ${v(entity.phone)}`].filter(Boolean)
  return parts.length ? parts.join(', ') : PH[locale].contact
}

/** «Последнее обновление: 30.10.2026» (или с пометкой [ДАТА], пока дата не указана). */
export function documentsUpdatedText(locale: Locale): string {
  return `${UPDATED[locale]}: ${v(entity.documentsUpdatedAt) || PH[locale].date}`
}
