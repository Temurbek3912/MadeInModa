'use client'
import { useState, useMemo, useEffect, useRef } from 'react'
import Link from 'next/link'
import SafeImage from '@/components/ui/SafeImage'
import { notFound } from 'next/navigation'
import { useLocale } from '@/hooks/useLocale'
import { useCartItems } from '@/hooks/useCart'
import { useFavorites } from '@/hooks/useFavorites'
import { useProduct, useRelatedProducts, useAlsoBoughtProducts } from '@/hooks/useProducts'
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed'
import { useHydrated } from '@/hooks/shared/useHydrated'
import { useT, formatPrice } from '@/lib/i18n'
import ProductCard from '@/components/ui/ProductCard'
import ReviewsSection from '@/components/product/ReviewsSection'
import RecentlyViewedSection from '@/components/product/RecentlyViewedSection'
import type { ProductDTO } from '@/core/dto/ProductDTO'

interface Props {
  slug: string
  /** Товар, уже полученный сервером в `page.tsx` — с ним страница отдаётся сразу готовой, без второго запроса. */
  initialProduct?: ProductDTO | null
}

export default function ProductPageClient({ slug, initialProduct }: Props) {
  const locale = useLocale()
  const { data: product, isLoading } = useProduct(slug, locale, initialProduct)
  // 31.10.2026: страница теперь целиком отрисовывается на сервере, а избранное лежит в localStorage
  // (zustand persist подтягивает его в браузере ДО первого рендера, на сервере его нет). Без этой
  // защиты у товара из избранного серверная разметка (пустое сердце) расходилась бы с браузерной
  // (закрашенное) — React #418, а класс/fill сердца в продакшене остались бы серверными.
  const hydrated = useHydrated()
  const { data: related } = useRelatedProducts(product?.id ?? null, product?.categorySlug, locale, product?.season)
  const { data: alsoBought } = useAlsoBoughtProducts(product?.id ?? null, locale)
  const { productIds: recentlyViewedIds, addProduct: trackRecentlyViewed } = useRecentlyViewed()
  const { add } = useCartItems()
  const { toggle, has } = useFavorites()
  const t = useT(locale)

  useEffect(() => {
    if (product) trackRecentlyViewed(product.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id])

  const [activeImg, setActiveImg] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const [origin, setOrigin] = useState({ x: 50, y: 50 })
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const zoomContainerRef = useRef<HTMLDivElement>(null)
  const dragState = useRef<{ startX: number; startY: number; moved: boolean; panStartX: number; panStartY: number } | null>(null)
  const [selectedSize, setSelectedSize] = useState<string | null>(null)
  const [selectedColor, setSelectedColor] = useState<string | null>(null)
  const [added, setAdded] = useState(false)
  const [selectionError, setSelectionError] = useState(false)
  const [openSection, setOpenSection] = useState<string | null>('description')

  // Смена фото (стрелками/миниатюрами) внутри открытого лайтбокса должна
  // сбрасывать зум — иначе второе фото открылось бы уже приближенным к
  // точке, выбранной ещё на первом.
  useEffect(() => { setZoomed(false); setPan({ x: 0, y: 0 }) }, [activeImg])

  // Конкретный вариант (размер × цвет) — у него своя цена, остаток, фото.
  // Если у выбранного цвета есть собственные фото, показываем их вместо общих фото товара.
  const selectedVariant = useMemo(() => {
    if (!product || !selectedSize || !selectedColor) return null
    return product.variants.find(v => v.size === selectedSize && v.colorName === selectedColor && v.isActive) ?? null
  }, [product, selectedSize, selectedColor])

  if (isLoading) {
    return (
      <div className="wrapper py-16">
        <div className="grid lg:grid-cols-2 gap-12">
          <div className="aspect-[3/4] skeleton" />
          <div className="space-y-4">
            <div className="h-4 w-1/3 skeleton" />
            <div className="h-8 w-2/3 skeleton" />
            <div className="h-6 w-1/4 skeleton" />
          </div>
        </div>
      </div>
    )
  }

  if (!product) notFound()

  const wished = hydrated && has(product.id)
  const displayImages = selectedVariant && selectedVariant.images.length > 0 ? selectedVariant.images : product.images
  const displayPrice = selectedVariant?.price ?? product.minPrice
  const displayCompareAt = selectedVariant?.compareAtPrice
  const displayDiscount = selectedVariant?.discountPercent

  function handleAddToCart() {
    if (!selectedSize || !selectedColor || !selectedVariant) {
      setSelectionError(true)
      setTimeout(() => setSelectionError(false), 2000)
      return
    }
    add(product!.id, selectedVariant.id)
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
  }

  // Клик vs перетаскивание различаем порогом сдвига (6px) между pointerdown
  // и pointerup — иначе любой тап по зумленному фото для панорамирования
  // случайно зумил бы обратно.
  function handleZoomPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragState.current = { startX: e.clientX, startY: e.clientY, moved: false, panStartX: pan.x, panStartY: pan.y }
  }

  function handleZoomPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragState.current
    if (!drag || !zoomed) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) > 6) drag.moved = true
    if (drag.moved) setPan({ x: drag.panStartX + dx, y: drag.panStartY + dy })
  }

  function handleZoomPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragState.current
    dragState.current = null
    if (!drag || drag.moved) return // было панорамирование, не клик
    if (!zoomed) {
      const rect = zoomContainerRef.current?.getBoundingClientRect()
      if (rect) {
        setOrigin({ x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 })
      }
      setPan({ x: 0, y: 0 })
      setZoomed(true)
    } else {
      setZoomed(false)
      setPan({ x: 0, y: 0 })
    }
  }

  // 2026-07, фаза 1 п.6 бэклога: раньше здесь был один захардкоженный текст
  // на ВСЕ товары — теперь реальные данные конкретного товара. Пустая
  // строка = ещё не заполнено владельцем в админке — нейтральный fallback,
  // а не пустой блок и не выдуманный состав ткани.
  const notFilledIn = locale === 'ru' ? 'Информация уточняется — свяжитесь с менеджером.'
    : locale === 'uz' ? 'Ma\'lumot aniqlanmoqda — menejer bilan bog\'laning.'
    : 'Details coming soon — please contact us.'

  const sections = [
    { key: 'description', label: t.product.description, content: product.description },
    { key: 'composition', label: t.product.composition, content: product.composition || notFilledIn },
    { key: 'care',        label: t.product.care,        content: product.careInstructions || notFilledIn },
  ]

  return (
    <div className="min-h-screen bg-[var(--white)]">
      <div className="wrapper py-8">

        <nav className="flex items-center gap-2 text-2xs text-[var(--gray)] mb-8">
          <a href={`/${locale}`} className="hover:text-[var(--black)] transition-colors">{locale === 'ru' ? 'Главная' : locale === 'uz' ? 'Bosh sahifa' : 'Home'}</a>
          <span>/</span>
          <a href={`/${locale}/catalog`} className="hover:text-[var(--black)] transition-colors">{t.nav.catalog}</a>
          <span>/</span>
          <span className="text-[var(--black)]">{product.name}</span>
        </nav>

        <div className="grid lg:grid-cols-2 gap-12 xl:gap-20">

          <div className="flex flex-col md:flex-row gap-3">
            {/* 2026-08-02: раньше этой полоски миниатюр не было вообще на
                мобильных (`hidden md:flex` ниже относился ко ВСЕЙ галерее
                фото) — на телефоне не было никакой возможности посмотреть
                остальные фото товара, только первое. Десктопный вариант —
                тот же, что был. */}
            <div className="hidden md:flex flex-col gap-2 w-16 flex-shrink-0">
              {displayImages.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImg(i)}
                  className={`relative aspect-[3/4] overflow-hidden border-b-2 transition-all duration-150 ${activeImg === i ? 'border-[var(--black)]' : 'border-transparent opacity-60 hover:opacity-100'}`}
                >
                  <SafeImage src={img.url} alt={`${i + 1}`} fill sizes="64px" className="object-cover" />
                </button>
              ))}
            </div>

            <div className="flex-1">
              {/* 31.10.2026: бейджи «NEW»/«-N%» вынесены ИЗ кнопки в соседний слой. Пока они были
                  внутри, у кнопки был видимый текст, а подпись («Увеличить фото») его не содержала —
                  проверка доступности (label-content-name-mismatch): голосовое управление «нажми NEW»
                  не находило кнопку. Теперь у кнопки видимого текста нет, подпись однозначна.
                  Вид тот же: обёртка по размеру кнопки, бейджи в её углу. */}
              <div className="relative">
                <button
                  onClick={() => setLightboxOpen(true)}
                  aria-label={locale === 'ru' ? 'Увеличить фото' : locale === 'uz' ? "Rasmni kattalashtirish" : 'Zoom photo'}
                  className="relative w-full aspect-[3/4] overflow-hidden bg-[var(--gray-light)] block cursor-zoom-in"
                >
                  <SafeImage
                    src={displayImages[activeImg]?.url ?? displayImages[0]?.url}
                    alt={product.name}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    priority
                    fetchPriority="high"
                    className="object-cover"
                  />
                  <span className="hidden md:flex absolute bottom-4 right-4 w-9 h-9 bg-white/90 rounded-full items-center justify-center">
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
                  </span>
                </button>
                <div className="absolute top-4 left-4 flex flex-col gap-2 pointer-events-none">
                  {product.isNew && <span className="label-xs bg-[var(--ink)] text-white px-2 py-1">{t.product.new}</span>}
                  {displayDiscount && <span className="label-xs bg-[var(--rose-fill)] text-white px-2 py-1">-{displayDiscount}%</span>}
                </div>
              </div>

              {/* Мобильная навигация по фото — свайпаемая горизонтальная полоска + точки. */}
              {displayImages.length > 1 && (
                <>
                  <div className="flex md:hidden gap-2 overflow-x-auto pb-1 pt-3 snap-x snap-mandatory scrollbar-hide">
                    {displayImages.map((img, i) => (
                      <button
                        key={img.id}
                        onClick={() => setActiveImg(i)}
                        className={`relative flex-shrink-0 w-14 aspect-[3/4] snap-start overflow-hidden border-b-2 transition-all duration-150 ${activeImg === i ? 'border-[var(--black)]' : 'border-transparent opacity-60'}`}
                      >
                        <SafeImage src={img.url} alt={`${i + 1}`} fill sizes="56px" className="object-cover" />
                      </button>
                    ))}
                  </div>
                  {/* Точки: видимая точка по-прежнему мелкая, но кнопка вокруг неё ≥24px (w-7 = 1.75rem
                      = 24.5px при корне сайта 14px; w-6 дало бы 21px и не прошло бы) — иначе пальцем
                      не попасть (проверка размера цели касания, WCAG 2.5.8). */}
                  <div className="flex md:hidden justify-center mt-0.5">
                    {displayImages.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveImg(i)}
                        aria-label={`${i + 1}/${displayImages.length}`}
                        className="w-7 h-7 flex items-center justify-center"
                      >
                        <span className={`block w-1.5 h-1.5 rounded-full transition-colors ${activeImg === i ? 'bg-[var(--black)]' : 'bg-[var(--gray-border)]'}`} />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {lightboxOpen && (
            <div
              className="fixed inset-0 z-[110] bg-black flex items-center justify-center"
              onClick={() => { setLightboxOpen(false); setZoomed(false); setPan({ x: 0, y: 0 }) }}
            >
              <button
                onClick={() => { setLightboxOpen(false); setZoomed(false); setPan({ x: 0, y: 0 }) }}
                aria-label="Close"
                className="absolute top-4 right-4 z-10 w-10 h-10 flex items-center justify-center text-white/80 hover:text-white"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>

              {!zoomed && (
                <span className="absolute bottom-5 left-1/2 -translate-x-1/2 text-white/60 text-2xs tracking-wide pointer-events-none">
                  {locale === 'ru' ? 'Нажмите на фото, чтобы приблизить' : locale === 'uz' ? "Yaqinlashtirish uchun rasmga bosing" : 'Tap photo to zoom'}
                </span>
              )}

              {!zoomed && displayImages.length > 1 && (
                <>
                  <button
                    onClick={(e) => { e.stopPropagation(); setActiveImg(i => (i - 1 + displayImages.length) % displayImages.length) }}
                    aria-label="Previous"
                    className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center text-white/80 hover:text-white"
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="15 18 9 12 15 6"/></svg>
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); setActiveImg(i => (i + 1) % displayImages.length) }}
                    aria-label="Next"
                    className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center text-white/80 hover:text-white"
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="9 18 15 12 9 6"/></svg>
                  </button>
                </>
              )}

              {/* 29.09.2026: "повторный клик — фото на весь экран (зум)".
                  Раньше тут был простой object-contain в рамке max-w-3xl/
                  90vw/85vh — увеличенный просмотр, но не на весь экран и
                  без собственно зума. Теперь контейнер — весь экран
                  (inset-0, без рамки), а клик/тап по фото переключает
                  zoomed: сначала (не зумлено) — вписанное изображение на
                  весь экран; клик — масштаб ×2.5 с origin ровно в точке
                  клика (видно именно то место, куда ткнули — важно для
                  одежды: разглядеть ткань/строчку/фурнитуру); пока
                  зумлено — перетаскивание панорамирует (pointer-события,
                  единый обработчик для мыши и тача), клик без сдвига
                  (< 6px) зумит обратно. Без новых npm-зависимостей —
                  обычный CSS transform + pointer events. */}
              <div
                ref={zoomContainerRef}
                onClick={(e) => e.stopPropagation()}
                onPointerDown={handleZoomPointerDown}
                onPointerMove={handleZoomPointerMove}
                onPointerUp={handleZoomPointerUp}
                onPointerLeave={() => { dragState.current = null }}
                className={`relative w-full h-full overflow-hidden touch-none ${zoomed ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`}
              >
                <SafeImage
                  src={displayImages[activeImg]?.url ?? displayImages[0]?.url}
                  alt={product.name}
                  fill
                  sizes="100vw"
                  className="object-contain select-none"
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomed ? 2.5 : 1})`,
                    transformOrigin: `${origin.x}% ${origin.y}%`,
                    transition: dragState.current?.moved ? 'none' : 'transform 200ms ease-out',
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-col">

            <p className="text-2xs font-medium tracking-[0.25em] uppercase text-[var(--gold-text)] mb-2">{product.brand}</p>
            <h1 className="font-serif text-2xl md:text-3xl font-normal text-[var(--black)] mb-4 leading-snug">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 mb-8">
              <span className="text-xl font-medium">{formatPrice(displayPrice, locale)}</span>
              {displayCompareAt && (
                <span className="text-sm text-[var(--gray)] line-through">{formatPrice(displayCompareAt, locale)}</span>
              )}
              {displayDiscount && (
                <span className="text-sm text-[var(--rose-text)] font-medium">-{displayDiscount}%</span>
              )}
            </div>

            {/* Цвет — выбор обязателен наравне с размером (сетка размер×цвет) */}
            {product.availableColors.length > 0 && (
              <div className="mb-6">
                <p className="text-2xs font-medium tracking-wider uppercase mb-3">
                  {t.product.color} {selectedColor && <span className="text-[var(--gray)] font-normal">— {selectedColor}</span>}
                </p>
                <div className="flex gap-3">
                  {product.availableColors.map(c => (
                    <button
                      key={c.name}
                      title={c.name}
                      data-testid="color-option"
                      onClick={() => { setSelectedColor(c.name); setSelectionError(false) }}
                      className={`w-7 h-7 rounded-full border-2 transition-all ${selectedColor === c.name ? 'border-[var(--black)] scale-110' : 'border-[var(--gray-border)] hover:border-[var(--black)]'}`}
                      style={{ background: c.hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <p className="text-2xs font-medium tracking-wider uppercase">{t.product.size}</p>
                <Link href={`/${locale}/info/size-guide`} className="text-2xs text-[var(--gray)] underline underline-offset-2 hover:text-[var(--black)] transition-colors">
                  {locale === 'ru' ? 'Таблица размеров' : locale === 'uz' ? 'O\'lcham jadvali' : 'Size guide'}
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.availableSizes.map(size => {
                  // Доступность размера зависит от выбранного цвета — это и есть сетка размер×цвет:
                  // одна и та же "M" может быть в наличии для чёрного и закончиться для белого.
                  const variant = selectedColor
                    ? product.variants.find(v => v.size === size && v.colorName === selectedColor)
                    : product.variants.find(v => v.size === size)
                  const inStock = (variant?.stock ?? 0) > 0
                  const isSelected = selectedSize === size
                  return (
                    <button
                      key={size}
                      onClick={() => { setSelectedSize(size); setSelectionError(false) }}
                      disabled={!inStock}
                      data-testid="size-option"
                      className={`min-w-[52px] px-3 py-2.5 text-xs font-medium border transition-all duration-150
                        ${isSelected ? 'bg-[var(--black)] text-[var(--white)] border-[var(--black)]' :
                          !inStock ? 'border-[var(--gray-border)] text-[var(--gray)] line-through cursor-not-allowed' :
                          'border-[var(--gray-border)] text-[var(--black)] hover:border-[var(--black)]'}`}
                    >
                      {size}
                    </button>
                  )
                })}
              </div>
              {selectionError && (
                <p className="mt-2 text-xs text-[var(--rose-text)]">
                  {locale === 'ru' ? 'Пожалуйста, выберите размер и цвет' : locale === 'uz' ? 'Iltimos, o\'lcham va rangni tanlang' : 'Please select size and color'}
                </p>
              )}
              {selectedVariant && (
                <p className="mt-2 text-2xs text-[var(--gray)]">
                  {t.product.inStock}: {selectedVariant.stock} {locale === 'ru' ? 'шт.' : locale === 'uz' ? 'dona' : 'pcs'} · SKU: {selectedVariant.sku}
                </p>
              )}
            </div>

            <div className="flex gap-3 mb-8">
              <button
                onClick={handleAddToCart}
                data-testid="add-to-cart-button"
                className={`flex-1 py-4 text-xs font-medium tracking-widest uppercase transition-all duration-200 border
                  ${added ? 'bg-[var(--rose-fill)] text-white border-[var(--rose-fill)]' :
                    selectionError ? 'bg-[var(--rose-light)] text-[var(--rose-dark)] border-[var(--rose)]' :
                    'btn-black border-[var(--black)]'}`}
              >
                {added ? `✓ ${locale === 'ru' ? 'Добавлено' : locale === 'uz' ? 'Qo\'shildi' : 'Added'}` : t.product.addToCart}
              </button>
              <button
                onClick={() => toggle(product.id)}
                className={`w-14 h-14 border flex items-center justify-center transition-all duration-200
                  ${wished ? 'border-[var(--rose)] text-[var(--rose)]' : 'border-[var(--gray-border)] text-[var(--black)] hover:border-[var(--black)]'}`}
                aria-label={t.product.addToWishlist}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill={wished ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </button>
            </div>

            <div className="divide-y divide-[var(--gray-border)] border-t border-[var(--gray-border)]">
              {sections.map(sec => (
                <div key={sec.key}>
                  <button
                    onClick={() => setOpenSection(openSection === sec.key ? null : sec.key)}
                    className="w-full flex items-center justify-between py-4 text-2xs font-medium tracking-widest uppercase"
                  >
                    {sec.label}
                    <span className="text-lg leading-none">{openSection === sec.key ? '−' : '+'}</span>
                  </button>
                  {openSection === sec.key && (
                    <p className="pb-4 text-xs text-[var(--gray)] leading-relaxed">{sec.content}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <ReviewsSection productId={product.id} locale={locale} />

        {alsoBought && alsoBought.length > 0 && (
          <div className="mt-24">
            <h2 className="font-serif text-2xl font-normal mb-10 text-[var(--black)]">{t.product.alsoBought}</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-10">
              {alsoBought.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          </div>
        )}

        {related && related.length > 0 && (
          <div className="mt-24">
            <h2 className="font-serif text-2xl font-normal mb-10 text-[var(--black)]">{t.product.similarProducts}</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-10">
              {related.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          </div>
        )}
      </div>

      <RecentlyViewedSection excludeProductId={product.id} productIds={recentlyViewedIds} />
    </div>
  )
}
