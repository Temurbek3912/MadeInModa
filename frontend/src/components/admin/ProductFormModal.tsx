'use client'
import { useEffect, useState } from 'react'
import { useCreateProduct, useUpdateProduct } from '@/hooks/useProducts'
import { useAdminCategories } from '@/hooks/useCategories'
import ImageUploader from './ImageUploader'
import VariantMatrixEditor, { type VariantDraft } from './VariantMatrixEditor'
import type { UploadedImage } from '@/core/services/ImageUploadService'
import type { Product, Season } from '@/core/domain'
import { resolveImageAlt } from '@/core/domain'

interface Props {
  product?: Product | null
  onClose: () => void
  onSaved: () => void
}

type LocaleKey = 'ru' | 'uz' | 'en'
const LANG_TABS: { key: LocaleKey; label: string; flag: string }[] = [
  { key: 'ru', label: 'Русский', flag: '🇷🇺' },
  { key: 'uz', label: "O'zbek", flag: '🇺🇿' },
  { key: 'en', label: 'English', flag: '🇬🇧' },
]

function emptyNames(): Record<LocaleKey, string> {
  return { ru: '', uz: '', en: '' }
}

export default function ProductFormModal({ product, onClose, onSaved }: Props) {
  const isEdit = !!product
  const { data: categories } = useAdminCategories()
  const { createProduct, isSubmitting: isCreating, error: createError } = useCreateProduct()
  const { updateProduct, isSubmitting: isUpdating, error: updateError } = useUpdateProduct()

  const [activeLang, setActiveLang] = useState<LocaleKey>('ru')
  const [names, setNames] = useState<Record<LocaleKey, string>>(() => {
    if (!product) return emptyNames()
    const result = emptyNames()
    product.translations.forEach(t => { result[t.locale] = t.fields.name })
    return result
  })
  const [descriptions, setDescriptions] = useState<Record<LocaleKey, string>>(() => {
    if (!product) return emptyNames()
    const result = emptyNames()
    product.translations.forEach(t => { result[t.locale] = t.fields.description })
    return result
  })
  const [compositions, setCompositions] = useState<Record<LocaleKey, string>>(() => {
    if (!product) return emptyNames()
    const result = emptyNames()
    product.translations.forEach(t => { result[t.locale] = t.fields.composition })
    return result
  })
  const [careInstructions, setCareInstructions] = useState<Record<LocaleKey, string>>(() => {
    if (!product) return emptyNames()
    const result = emptyNames()
    product.translations.forEach(t => { result[t.locale] = t.fields.careInstructions })
    return result
  })
  const [brand, setBrand] = useState(product?.brand || '')
  const [categoryId, setCategoryId] = useState(product?.categoryId || categories?.[0]?.id || '')
  const [basePrice, setBasePrice] = useState(product?.basePrice?.toString() || '')
  const [isNew, setIsNew] = useState(product?.isNew ?? true)
  const [isFeatured, setIsFeatured] = useState(product?.isFeatured ?? false)
  // 2026-08-11: раньше отправлялось жёстко захардкоженное 'all' (см. handleSubmit)
  // без единого поля выбора в форме — сезон товара по факту нельзя было
  // задать иначе, чем прямым вызовом API в обход админки.
  const [season, setSeason] = useState<Season>(product?.season ?? 'all')
  // 2026-08-28: было `|| 'draft'` — НОВЫЙ товар (product === undefined)
  // по умолчанию создавался скрытым. Сохранялся в БД без ошибок, был
  // виден в списке админки (тот список статус не фильтрует), но НИКОГДА
  // не появлялся на клиентском сайте — публичный каталог жёстко требует
  // status=ACTIVE (см. ProductService.list_filtered на backend). Именно
  // это стояло за жалобой "добавил товар в админке — на сайте его нет":
  // не баг синхронизации, а то, что товар оставался черновиком, если
  // админ не заметил и не переключил дропдаун "Статус показа на сайте"
  // внизу длинной формы. Для НОВОГО товара по умолчанию теперь 'active' —
  // редактирование уже существующего товара по-прежнему показывает и
  // сохраняет его текущий статус, это поведение не менялось.
  const [status, setStatus] = useState<Product['status']>(product?.status || 'active')
  const [images, setImages] = useState<UploadedImage[]>(
    product?.images.map(img => ({ url: img.url, alt: resolveImageAlt(img, 'ru'), width: 0, height: 0 })) || []
  )
  const [variants, setVariants] = useState<VariantDraft[]>(
    product?.variants.map(v => ({
      size: v.size, colorName: v.colorName, colorHex: v.colorHex,
      price: v.price.toString(), compareAtPrice: v.compareAtPrice?.toString() || '', stock: v.stock.toString(),
    })) || []
  )

  /**
   * Баг (2026-07-30): `categoryId` инициализировался один раз при первом
   * рендере через `useState(... || categories?.[0]?.id || '')`. Но
   * `useAdminCategories()` — асинхронный хук (см. useAsync.ts): на первом
   * рендере `categories` ВСЕГДА ещё `null` (данные приходят позже через
   * useEffect), значит для НОВОГО товара categoryId навсегда оставался
   * пустой строкой, если сотрудник не трогал <select> руками — товар
   * визуально выглядел с выбранной категорией (браузер сам подсвечивает
   * первый <option>), но реально уходил на backend с пустым category_id
   * и создание падало. Для редактирования существующего товара баг не
   * проявлялся, т.к. там categoryId уже приходит из product.categoryId.
   */
  useEffect(() => {
    if (!categoryId && categories && categories.length > 0) {
      setCategoryId(categories[0].id)
    }
  }, [categories, categoryId])

  const nameErrors: Record<LocaleKey, boolean> = {
    ru: !names.ru.trim(), uz: !names.uz.trim(), en: !names.en.trim(),
  }
  const hasAnyNameError = Object.values(nameErrors).some(Boolean)
  const basePriceNum = Number(basePrice)
  const isBasePriceValid = basePrice.trim() !== '' && Number.isFinite(basePriceNum) && basePriceNum > 0
  // "Нет ограничений при добавлении" (2026-07-30): раньше `basePrice` и
  // остаток проверялись только на непустоту — строка "0" и "-500" обе
  // проходили как "истинные" непустые строки. Плюс category_id вообще не
  // входил в проверку — см. баг выше. Добавлены реальные проверки.
  const hasInvalidVariantNumbers = variants.some(v => {
    const price = v.price.trim() === '' ? null : Number(v.price)
    const compareAt = v.compareAtPrice.trim() === '' ? null : Number(v.compareAtPrice)
    const stock = Number(v.stock)
    return (price !== null && (!Number.isFinite(price) || price < 0))
      || (compareAt !== null && (!Number.isFinite(compareAt) || compareAt < 0))
      || !Number.isFinite(stock) || stock < 0
  })
  const isFormValid = !hasAnyNameError && brand.trim() !== '' && isBasePriceValid
    && Boolean(categoryId) && images.length > 0 && variants.length > 0 && !hasInvalidVariantNumbers
  const isSubmitting = isCreating || isUpdating
  const submitError = createError || updateError

  async function handleSubmit() {
    if (!isFormValid) return

    const translations = LANG_TABS.map(t => ({
      locale: t.key,
      fields: {
        name: names[t.key],
        description: descriptions[t.key],
        composition: compositions[t.key],
        careInstructions: careInstructions[t.key],
      },
    }))

    const payload = {
      translations,
      seo: [{ locale: 'ru' as const, fields: { metaTitle: `${names.ru} — Made in Moda`, metaDescription: descriptions.ru.slice(0, 160) } }],
      brand,
      categoryId,
      basePrice: Number(basePrice),
      status,
      isNew,
      isFeatured,
      season,
      images: images.map(img => ({ url: img.url, alt: img.alt })),
      variants: variants.map(v => ({
        size: v.size,
        colorName: v.colorName,
        colorHex: v.colorHex,
        price: v.price ? Number(v.price) : Number(basePrice),
        compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : undefined,
        stock: Number(v.stock) || 0,
      })),
    }

    if (isEdit && product) {
      await updateProduct(product.id, payload)
    } else {
      await createProduct(payload)
    }
    onSaved()
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/50" onClick={onClose}>
      <div
        className="bg-white w-full sm:max-w-3xl h-[95vh] sm:h-auto sm:max-h-[92vh] overflow-y-auto shadow-2xl rounded-t-2xl sm:rounded-lg"
        onClick={e => e.stopPropagation()}
      >

        <div className="sticky top-0 bg-white border-b border-[#E8E8E8] px-5 sm:px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-lg font-semibold text-[#0A0A0A]">{isEdit ? 'Изменить товар' : 'Новый товар'}</h2>
          <button onClick={onClose} className="w-9 h-9 flex items-center justify-center text-[#767676] hover:text-[#0A0A0A] transition-colors">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-7">

          {/* Шаг 1: фото — самое заметное, первое действие */}
          <div>
            <label className="block text-base font-semibold text-[#0A0A0A] mb-3">
              1. Фотографии <span className="text-red-500">*</span>
            </label>
            <ImageUploader images={images} onChange={setImages} />
          </div>

          {/* Шаг 2: название */}
          <div>
            <label className="block text-base font-semibold text-[#0A0A0A] mb-3">
              2. Название товара <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-1 mb-3 bg-[#F0F0F0] rounded-lg p-1 w-fit">
              {LANG_TABS.map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveLang(tab.key)}
                  className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md transition-all relative
                    ${activeLang === tab.key ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#767676]'}`}
                >
                  <span>{tab.flag}</span>
                  {tab.label}
                  {nameErrors[tab.key] && <span className="w-1.5 h-1.5 rounded-full bg-red-500" />}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div>
                <input
                  type="text"
                  value={names[activeLang]}
                  onChange={e => setNames(prev => ({ ...prev, [activeLang]: e.target.value }))}
                  placeholder="Например: Платье вечернее"
                  className={`w-full text-base px-4 py-3 border-2 rounded-lg focus:outline-none transition-colors ${nameErrors[activeLang] ? 'border-red-400' : 'border-[#E8E8E8] focus:border-[#0A0A0A]'}`}
                />
                {nameErrors[activeLang] && <p className="text-sm text-red-500 mt-1.5">Заполните название на этом языке</p>}
              </div>
              <div>
                <label className="block text-sm text-[#767676] mb-1.5">Описание (необязательно)</label>
                <textarea
                  rows={3}
                  value={descriptions[activeLang]}
                  onChange={e => setDescriptions(prev => ({ ...prev, [activeLang]: e.target.value }))}
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none resize-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-sm text-[#767676] mb-1.5">Из чего сделано (необязательно)</label>
                <input
                  type="text"
                  value={compositions[activeLang]}
                  onChange={e => setCompositions(prev => ({ ...prev, [activeLang]: e.target.value }))}
                  placeholder="Например: 100% хлопок"
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                />
                <p className="text-sm text-[#767676] mt-1.5">
                  Это увидит покупатель на странице товара — если оставить пустым, покажем нейтральную фразу вместо выдумки.
                </p>
              </div>
              <div>
                <label className="block text-sm text-[#767676] mb-1.5">Как ухаживать (необязательно)</label>
                <textarea
                  rows={2}
                  value={careInstructions[activeLang]}
                  onChange={e => setCareInstructions(prev => ({ ...prev, [activeLang]: e.target.value }))}
                  placeholder="Например: Стирать при 30°C, не отбеливать, гладить при низкой температуре"
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none resize-none transition-colors"
                />
              </div>
            </div>

            {hasAnyNameError && (
              <p className="mt-3 text-sm text-amber-700 bg-amber-50 rounded-lg px-4 py-2.5 border border-amber-200">
                ⚠ Заполните название на всех 3 языках перед сохранением.
              </p>
            )}
          </div>

          {/* Шаг 3: бренд, категория, цена */}
          <div>
            <label className="block text-base font-semibold text-[#0A0A0A] mb-3">3. Бренд, категория и цена</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm text-[#767676] mb-1.5">Бренд <span className="text-red-500">*</span></label>
                <input
                  value={brand}
                  onChange={e => setBrand(e.target.value)}
                  placeholder="Например: ZARA"
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-sm text-[#767676] mb-1.5">Категория</label>
                {categories && categories.length > 0 ? (
                  <select
                    value={categoryId}
                    onChange={e => setCategoryId(e.target.value)}
                    className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                  >
                    {categories.map(c => <option key={c.id} value={c.id}>{c.translations.find(t => t.locale === 'ru')?.fields.name}</option>)}
                  </select>
                ) : (
                  <p className="text-sm text-red-500 py-3">Нет категорий — добавьте хотя бы одну</p>
                )}
              </div>
            </div>

            <label className="block text-sm text-[#767676] mb-1.5">Цена (сум) <span className="text-red-500">*</span></label>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              value={basePrice}
              onChange={e => setBasePrice(e.target.value)}
              placeholder="890000"
              className={`w-full sm:max-w-xs text-base px-4 py-3 border-2 rounded-lg focus:outline-none transition-colors ${!isBasePriceValid && basePrice.trim() !== '' ? 'border-red-400' : 'border-[#E8E8E8] focus:border-[#0A0A0A]'}`}
            />
            {!isBasePriceValid && basePrice.trim() !== '' && (
              <p className="text-sm text-red-500 mt-1.5">Цена должна быть больше 0</p>
            )}
            <p className="text-sm text-[#767676] mt-1.5">Можно указать другую цену для конкретного размера/цвета ниже.</p>
          </div>

          {/* Шаг 4: размеры и цвета */}
          <div>
            <label className="block text-base font-semibold text-[#0A0A0A] mb-3">
              4. Размеры и цвета <span className="text-red-500">*</span>
            </label>
            <VariantMatrixEditor variants={variants} onChange={setVariants} basePrice={basePrice || '0'} />
            {hasInvalidVariantNumbers && (
              <p className="mt-3 text-sm text-red-600 bg-red-50 rounded-lg px-4 py-2.5 border border-red-200">
                Цена и остаток не могут быть отрицательными — проверьте значения выше.
              </p>
            )}
          </div>

          {/* Дополнительно */}
          <div className="bg-[#FAFAFA] rounded-lg p-4 space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={isNew} onChange={e => setIsNew(e.target.checked)} className="w-5 h-5 cursor-pointer" />
              <span className="text-base">Отметить как новинку</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={isFeatured} onChange={e => setIsFeatured(e.target.checked)} className="w-5 h-5 cursor-pointer" />
              <span className="text-base">Показать на главной странице</span>
            </label>
            <div className="flex items-center gap-3 pt-1">
              <span className="text-base text-[#767676]">Сезон:</span>
              <select
                value={season}
                onChange={e => setSeason(e.target.value as Season)}
                className="text-base border-2 border-[#E8E8E8] rounded-lg px-3 py-2 focus:outline-none focus:border-[#0A0A0A]"
              >
                <option value="all">Всесезонный</option>
                <option value="spring">Весна</option>
                <option value="summer">Лето</option>
                <option value="autumn">Осень</option>
                <option value="winter">Зима</option>
              </select>
            </div>
            <p className="text-sm text-[#767676]">
              Используется для фильтра «Сезон» в каталоге и в сезонных подборках на главной.
              «Всесезонный» — товар будет виден при фильтре по любому конкретному сезону.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <span className="text-base text-[#767676]">Статус показа на сайте:</span>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as Product['status'])}
                className="text-base border-2 border-[#E8E8E8] rounded-lg px-3 py-2 focus:outline-none focus:border-[#0A0A0A]"
              >
                <option value="draft">Черновик (скрыт)</option>
                <option value="active">Опубликован (виден всем)</option>
                <option value="archived">В архиве</option>
              </select>
            </div>
          </div>

          {submitError && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-4 py-3 border border-red-200">{submitError}</p>
          )}
        </div>

        <div className="sticky bottom-0 bg-white border-t border-[#E8E8E8] px-5 sm:px-6 py-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button type="button" onClick={onClose} className="text-base px-5 py-3 rounded-lg border-2 border-[#E8E8E8] hover:border-[#0A0A0A] transition-colors order-2 sm:order-1">
            Отмена
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!isFormValid || isSubmitting}
            className="text-base font-semibold px-6 py-3.5 rounded-lg bg-[#0A0A0A] text-white hover:opacity-85 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed order-1 sm:order-2"
          >
            {isSubmitting ? 'Сохранение...' : isEdit ? 'Сохранить изменения' : 'Создать товар'}
          </button>
        </div>
      </div>
    </div>
  )
}
