'use client'
import { memo, useState } from 'react'
import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import { useIsFavorite, toggleFavorite } from '@/hooks/useFavorites'
import { useT, formatPrice } from '@/lib/i18n'
import type { ProductSummaryDTO } from '@/core/dto'
import SafeImage from './SafeImage'

interface Props {
  product: ProductSummaryDTO
  priority?: boolean
  /**
   * 31.10.2026: карточка лежит на ВСЕГДА тёмной подложке (`--ink`, секция
   * «Скидки» на главной). Цвета текста у карточки — через `--black`/`--gray`/
   * `--gold-text`, рассчитанные на светлый фон страницы: в светлой теме название
   * и цена получались чёрными на чёрном (rgb(10,10,10) на rgb(10,10,10)) —
   * не видны вовсе, бренд и зачёркнутая цена — ниже порога контраста. Тот же
   * класс ошибки, что чинили 11.09 (см. CLAUDE.md, п.7). Статичные цвета,
   * не зависящие от темы сайта, — как в футере.
   */
  onDark?: boolean
}

/**
 * Принимает ProductSummaryDTO — уже разрешённое на нужный язык, плоское
 * представление товара для списков/каталога. Никакой работы с
 * translations[]/variants[] здесь не происходит — это обязанность
 * ProductService.toProductSummaryDTO(), а не UI-компонента.
 */
function ProductCard({ product, priority = false, onDark = false }: Props) {
  const locale = useLocale()
  // 05.11.2026: раньше здесь стоял полный `useFavorites()` — каждая карточка сама грузила избранное с сервера
  // (на главной 42 запроса) и перерисовывалась при любом изменении списка. Теперь — только «моё ли сердечко».
  const wished = useIsFavorite(product.id)
  const t = useT(locale)

  const [hovering, setHovering] = useState(false)

  function handleWishlist(e: React.MouseEvent) {
    e.preventDefault()
    void toggleFavorite(product.id)
  }

  return (
    <Link
      href={`/${locale}/product/${product.slug}`}
      className="group block"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <div className="relative aspect-[3/4] bg-[var(--gray-light)] overflow-hidden mb-3">

        <SafeImage
          src={hovering && product.secondaryImageUrl ? product.secondaryImageUrl : product.primaryImageUrl}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          priority={priority}
          className="object-cover transition-all duration-700 group-hover:scale-[1.03]"
        />

        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          {product.isNew && (
            <span className="label-xs bg-[var(--ink)] text-white px-2 py-0.5">{t.product.new}</span>
          )}
          {product.maxDiscountPercent && (
            <span className="label-xs bg-[var(--rose-fill)] text-white px-2 py-0.5">-{product.maxDiscountPercent}%</span>
          )}
          {product.isTrending && !product.isNew && (
            <span className="label-xs bg-[var(--gold-fill)] text-white px-2 py-0.5">{t.product.trending}</span>
          )}
        </div>

        <button
          onClick={handleWishlist}
          className="absolute top-3 right-3 z-10 w-8 h-8 flex items-center justify-center bg-white/80 backdrop-blur-sm
            opacity-0 group-hover:opacity-100 transition-all duration-200 hover:bg-white"
          aria-label={t.product.addToWishlist}
        >
          <svg
            width="14" height="14" viewBox="0 0 24 24"
            fill={wished ? '#C4647A' : 'none'}
            stroke={wished ? '#C4647A' : 'currentColor'}
            strokeWidth="1.5"
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
          </svg>
        </button>

        {/* Подсказка "выберите размер и цвет" вместо мгновенного добавления в корзину —
            у товара теперь сетка размер×цвет, нельзя добавить "первый попавшийся" вариант не глядя */}
        <div className="card-actions z-10">
          <span className="block w-full py-3 text-xs font-medium tracking-widest uppercase text-center bg-[var(--white)] text-[var(--black)] group-hover:bg-[var(--black)] group-hover:text-[var(--white)] transition-all duration-200">
            {locale === 'ru' ? 'Выбрать размер' : locale === 'uz' ? 'O\'lcham tanlash' : 'Select size'}
          </span>
        </div>
      </div>

      <div>
        <p className={`text-xs ${onDark ? 'text-[var(--gold)]' : 'text-[var(--gold-text)]'} font-medium tracking-widest uppercase mb-1`}>{product.brand}</p>
        <p className={`text-sm font-light ${onDark ? 'text-white' : 'text-[var(--black)]'} leading-snug mb-2 line-clamp-2`}>{product.name}</p>

        <div className="flex items-baseline gap-2">
          <span className={`text-sm font-medium ${onDark ? 'text-white' : 'text-[var(--black)]'}`}>{formatPrice(product.minPrice, locale)}</span>
          {product.maxCompareAtPrice && (
            <span className={`text-xs ${onDark ? 'text-white/60' : 'text-[var(--gray)]'} line-through`}>{formatPrice(product.maxCompareAtPrice, locale)}</span>
          )}
        </div>

        {product.colorSwatches.length > 1 && (
          <div className="flex gap-1.5 mt-2">
            {product.colorSwatches.map((hex) => (
              <span
                key={hex}
                className="w-3 h-3 rounded-full border border-[var(--gray-border)]"
                style={{ background: hex }}
              />
            ))}
          </div>
        )}
      </div>
    </Link>
  )
}

/**
 * 05.11.2026: `memo` — на главной товары приходят четырьмя отдельными запросами, и страница перерисовывается
 * после каждого; без `memo` все уже показанные карточки перерисовывались заново (с пересчётом `next/image`).
 * Свойства карточки — объект товара (та же ссылка между перерисовками) и два флага, так что сравнение по
 * умолчанию достаточно.
 */
export default memo(ProductCard)
