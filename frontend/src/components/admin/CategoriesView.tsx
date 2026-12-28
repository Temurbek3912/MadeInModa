'use client'
import { useRef, useState } from 'react'
import { useAdminCategories, useCreateCategory, useUpdateCategory, useDeleteCategory } from '@/hooks/useCategories'
import { useAdminProducts } from '@/hooks/useProducts'
import { DEFAULT_LOCALE } from '@/core/domain'
import type { Category } from '@/core/domain'
import { SkeletonRows } from './Skeleton'
import SafeImage from '@/components/ui/SafeImage'
import { uploadImage, ImageUploadError } from '@/core/services/ImageUploadService'

const EMOJI_OPTIONS = ['👗','🧥','👖','👠','👜','💍','👕','🧣','🧢','🕶️','👙','🩱','🎒','👢','💄','✨']
const COLOR_PRESETS: { from: string; to: string; label: string }[] = [
  { from: '#3D1F30', to: '#9E4F70', label: 'Розовый' },
  { from: '#1F2D3D', to: '#4F7E9E', label: 'Синий' },
  { from: '#1F3530', to: '#3F8F78', label: 'Зелёный' },
  { from: '#3D2510', to: '#C97B3D', label: 'Оранжевый' },
  { from: '#2A1F3D', to: '#7A5FB8', label: 'Фиолетовый' },
  { from: '#3D1F2A', to: '#B8597D', label: 'Малиновый' },
  { from: '#1A1A1A', to: '#525252', label: 'Чёрный' },
  { from: '#4A3520', to: '#C9A24A', label: 'Золотой' },
]

function getName(cat: Category): string {
  return cat.translations.find(t => t.locale === DEFAULT_LOCALE)?.fields.name ?? cat.translations[0]?.fields.name ?? ''
}

export default function CategoriesView() {
  const { data: categories, isLoading, refetch } = useAdminCategories()
  const { data: products } = useAdminProducts()
  const { createCategory } = useCreateCategory()
  const { updateCategory } = useUpdateCategory()
  const { deleteCategory } = useDeleteCategory()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const [form, setForm] = useState({
    names: { ru: '', uz: '', en: '' },
    emoji: '👗', colorFrom: COLOR_PRESETS[0].from, colorTo: COLOR_PRESETS[0].to,
    imageUrl: null as string | null,
  })
  const [activeLang, setActiveLang] = useState<'ru' | 'uz' | 'en'>('ru')
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const photoInputRef = useRef<HTMLInputElement>(null)

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  function openCreate() {
    setEditing(null)
    setForm({ names: { ru: '', uz: '', en: '' }, emoji: '👗', colorFrom: COLOR_PRESETS[0].from, colorTo: COLOR_PRESETS[0].to, imageUrl: null })
    setPhotoError('')
    setModalOpen(true)
  }

  function openEdit(cat: Category) {
    setEditing(cat)
    const names = { ru: '', uz: '', en: '' }
    cat.translations.forEach(t => { names[t.locale] = t.fields.name })
    setForm({ names, emoji: cat.emoji, colorFrom: cat.colorFrom, colorTo: cat.colorTo, imageUrl: cat.imageUrl ?? null })
    setPhotoError('')
    setModalOpen(true)
  }

  /**
   * 29.10.2026 — фото категории вместо иконки. Файл идёт через тот же `/images/upload`, что и фото
   * товаров (backend сам проверяет содержимое, пережимает и делает варианты 400/800/1200px). В
   * категорию кладём вариант 800px: плитка на главной не шире ~600px, а на телефоне с плотным
   * экраном 800px хватает с запасом — нет смысла грузить 1200px на каждой плитке.
   */
  async function handlePhotoPicked(fileList: FileList | null) {
    const file = fileList?.[0]
    if (photoInputRef.current) photoInputRef.current.value = '' // чтобы тот же файл можно было выбрать снова
    if (!file) return
    setPhotoError('')
    setPhotoUploading(true)
    try {
      const img = await uploadImage(file)
      const url = img.srcset?.find(s => s.width === 800)?.url ?? img.url
      setForm(p => ({ ...p, imageUrl: url }))
    } catch (err) {
      setPhotoError(err instanceof ImageUploadError || err instanceof Error ? err.message : 'Не удалось загрузить фото')
    } finally {
      setPhotoUploading(false)
    }
  }

  function countProductsInCategory(categoryId: string): number {
    return products?.filter(p => p.categoryId === categoryId).length ?? 0
  }

  async function handleDelete(cat: Category) {
    const result = await deleteCategory(cat.id)
    if (!result.ok) {
      showToast(result.reason ?? 'Не удалось удалить категорию')
    } else {
      showToast('Категория удалена')
      refetch()
    }
    setConfirmDeleteId(null)
  }

  async function handleSave() {
    if (!form.names.ru.trim()) return

    const translations = (['ru', 'uz', 'en'] as const).map(locale => ({
      locale,
      fields: { name: form.names[locale] || form.names.ru },
    }))
    const seo = [{ locale: 'ru' as const, fields: { metaTitle: `${form.names.ru} — Made in Moda`, metaDescription: `${form.names.ru} в Фергане` } }]

    // 10.10.2026 — жалоба владельца: "категорию нельзя изменить". Нашёл
    // вживую (реальный backend, реальный логин): технически изменение
    // работает (проверил curl'ом как владелец) — проблема была здесь, в
    // ЭТОЙ функции. Раньше `await updateCategory(...)`/`createCategory(...)`
    // стояли БЕЗ try/catch — если запрос падал по любой причине (просрочен
    // токен, нет прав у текущего входа, сеть и т.п.), исключение просто
    // вылетало из `handleSave`, строки ниже (`showToast`, `setModalOpen
    // (false)`, `refetch()`) не выполнялись — модалка молча оставалась
    // открытой, никакой подсказки, что пошло не так. Выглядит ровно как
    // "нажал Сохранить — ничего не произошло". `handleDelete` рядом эту
    // ошибку не повторяет (там результат — `{ok, reason}`, не исключение) —
    // теперь и здесь так же: ошибка показывается тем же тостом, что и везде
    // в админке, вместо того чтобы беззвучно глотаться.
    try {
      if (editing) {
        await updateCategory(editing.id, { translations, seo, emoji: form.emoji, colorFrom: form.colorFrom, colorTo: form.colorTo, imageUrl: form.imageUrl })
        showToast('Категория обновлена')
      } else {
        await createCategory({ translations, seo, emoji: form.emoji, colorFrom: form.colorFrom, colorTo: form.colorTo, imageUrl: form.imageUrl })
        showToast('Категория добавлена')
      }
      setModalOpen(false)
      refetch()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось сохранить категорию')
    }
  }

  if (isLoading) {
    return <SkeletonRows count={4} />
  }

  return (
    <div className="space-y-4">

      {toast && (
        <div className="fixed top-6 right-6 z-[200] bg-[#0A0A0A] text-white text-sm px-5 py-3.5 rounded-lg shadow-lg max-w-sm">
          {toast}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-base text-[#767676]">{categories?.length ?? 0} категорий</p>
        <button onClick={openCreate} className="flex items-center gap-2 bg-[#0A0A0A] text-white px-5 py-3 rounded-lg text-base font-medium hover:opacity-85 transition-opacity">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Добавить категорию
        </button>
      </div>

      {!categories || categories.length === 0 ? (
        <div className="bg-white border border-[#E8E8E8] rounded-lg p-16 text-center">
          <p className="text-base text-[#767676] mb-4">Категорий пока нет — без них товары нельзя будет создавать</p>
          <button onClick={openCreate} className="text-base bg-[#0A0A0A] text-white rounded-lg px-6 py-3 hover:opacity-85 transition-opacity">
            Создать первую категорию
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map(cat => {
            const productCount = countProductsInCategory(cat.id)
            return (
              <div key={cat.id} className="bg-white border border-[#E8E8E8] rounded-lg overflow-hidden">
                <div
                  className="h-28 relative flex items-center justify-center text-5xl overflow-hidden"
                  style={{ background: `linear-gradient(135deg, ${cat.colorFrom}, ${cat.colorTo})` }}
                >
                  {cat.imageUrl ? (
                    <SafeImage src={cat.imageUrl} alt={getName(cat)} fill sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 100vw" className="object-cover" hideOnFail />
                  ) : (
                    <span className="opacity-90">{cat.emoji}</span>
                  )}
                  <div className="absolute inset-0 bg-black/10" />
                </div>
                <div className="p-4">
                  <h3 className="text-base font-semibold text-[#0A0A0A] mb-1">{getName(cat)}</h3>
                  <p className="text-sm text-[#767676] mb-4">{productCount} {productCount === 1 ? 'товар' : 'товаров'} в категории</p>
                  <div className="flex items-center gap-2">
                    <button onClick={() => openEdit(cat)} className="flex-1 text-sm font-medium border-2 border-[#E8E8E8] rounded-lg py-2.5 hover:border-[#0A0A0A] transition-colors">
                      Изменить
                    </button>
                    {confirmDeleteId === cat.id ? (
                      <div className="flex gap-1.5 flex-1">
                        <button onClick={() => handleDelete(cat)} className="flex-1 text-sm font-medium bg-red-600 text-white rounded-lg py-2.5 hover:bg-red-700 transition-colors">Да</button>
                        <button onClick={() => setConfirmDeleteId(null)} className="px-3 text-sm border-2 border-[#E8E8E8] rounded-lg">✕</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirmDeleteId(cat.id)} className="flex-1 text-sm font-medium text-red-600 border-2 border-red-200 rounded-lg py-2.5 hover:bg-red-50 transition-colors">
                        Удалить
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/50" onClick={() => setModalOpen(false)}>
          <div className="bg-white w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-lg" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-[#E8E8E8] px-5 sm:px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#0A0A0A]">{editing ? 'Изменить категорию' : 'Новая категория'}</h2>
              <button onClick={() => setModalOpen(false)} className="w-9 h-9 flex items-center justify-center text-[#767676] hover:text-[#0A0A0A]">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              <div
                className="h-40 rounded-lg relative overflow-hidden flex items-center justify-center text-4xl"
                style={{ background: `linear-gradient(135deg, ${form.colorFrom}, ${form.colorTo})` }}
                aria-label="Так категория выглядит на главной"
              >
                {form.imageUrl ? (
                  <SafeImage src={form.imageUrl} alt="" fill sizes="448px" className="object-cover" hideOnFail />
                ) : (
                  <span>{form.emoji}</span>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <p className="absolute bottom-3 left-4 right-4 font-serif text-xl text-white truncate">
                  {form.names[activeLang] || form.names.ru || 'Название категории'}
                </p>
              </div>

              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-1">Фото категории</label>
                <p className="text-sm text-[#767676] mb-3">
                  Фото заменит иконку на главной. Лучше вертикальное или квадратное, от 800 px. JPG, PNG или WEBP до 15 МБ. Без фото показывается иконка.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={photoUploading}
                    className="text-sm font-medium border-2 border-[#0A0A0A] rounded-lg px-4 py-2.5 hover:bg-[#F7F7F7] transition-colors disabled:opacity-50"
                  >
                    {photoUploading ? 'Загружаю…' : form.imageUrl ? 'Заменить фото' : 'Загрузить фото'}
                  </button>
                  {form.imageUrl && !photoUploading && (
                    <button
                      type="button"
                      onClick={() => { setForm(p => ({ ...p, imageUrl: null })); setPhotoError('') }}
                      className="text-sm font-medium text-red-600 border-2 border-red-200 rounded-lg px-4 py-2.5 hover:bg-red-50 transition-colors"
                    >
                      Убрать фото
                    </button>
                  )}
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                    onChange={e => void handlePhotoPicked(e.target.files)}
                  />
                </div>
                {photoError && <p role="alert" className="text-sm mt-2 font-medium text-[var(--rose-text)]">{photoError}</p>}
              </div>

              <div>
                <div className="flex gap-1 mb-3 bg-[#F0F0F0] rounded-lg p-1 w-fit">
                  {(['ru','uz','en'] as const).map(lang => (
                    <button
                      key={lang}
                      onClick={() => setActiveLang(lang)}
                      className={`px-4 py-2 text-sm font-medium rounded-md transition-all relative ${activeLang === lang ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#767676]'}`}
                    >
                      {lang.toUpperCase()}
                      {!form.names[lang]?.trim() && lang === 'ru' && <span className="ml-1 text-red-500">*</span>}
                    </button>
                  ))}
                </div>
                <input
                  value={form.names[activeLang]}
                  onChange={e => setForm(p => ({ ...p, names: { ...p.names, [activeLang]: e.target.value } }))}
                  placeholder={activeLang === 'ru' ? 'Например: Купальники' : activeLang === 'uz' ? 'Masalan: Kostyumlar' : 'E.g: Swimwear'}
                  className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2.5">Иконка категории <span className="font-normal text-[#767676]">— если фото нет</span></label>
                <div className="flex flex-wrap gap-2">
                  {EMOJI_OPTIONS.map(e => (
                    <button
                      key={e}
                      onClick={() => setForm(p => ({ ...p, emoji: e }))}
                      className={`w-11 h-11 text-xl flex items-center justify-center border-2 rounded-lg transition-all ${form.emoji === e ? 'border-[#0A0A0A] bg-[#F7F7F7]' : 'border-[#E8E8E8] hover:border-[#0A0A0A]'}`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-base font-semibold text-[#0A0A0A] mb-2.5">Цвет фона</label>
                <div className="flex flex-wrap gap-2.5">
                  {COLOR_PRESETS.map(c => (
                    <button
                      key={c.label}
                      title={c.label}
                      onClick={() => setForm(p => ({ ...p, colorFrom: c.from, colorTo: c.to }))}
                      className={`w-11 h-11 rounded-full border-2 transition-all ${form.colorFrom === c.from ? 'border-[#0A0A0A] scale-110' : 'border-transparent hover:border-[#767676]'}`}
                      style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-[#E8E8E8] px-5 sm:px-6 py-4 flex flex-col sm:flex-row gap-3">
              <button onClick={() => setModalOpen(false)} className="order-2 sm:order-1 text-base px-5 py-3 border-2 border-[#E8E8E8] rounded-lg hover:border-[#0A0A0A] transition-colors">Отмена</button>
              <button onClick={handleSave} disabled={!form.names.ru.trim() || photoUploading} className="order-1 sm:order-2 flex-1 text-base font-semibold bg-[#0A0A0A] text-white rounded-lg px-6 py-3 hover:opacity-85 transition-opacity disabled:opacity-40">
                {editing ? 'Сохранить' : 'Создать категорию'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
