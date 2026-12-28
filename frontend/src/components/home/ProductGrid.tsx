'use client'
import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import { useT } from '@/lib/i18n'
import ProductCard from '@/components/ui/ProductCard'
import type { ProductSummaryDTO } from '@/core/dto'

interface Props {
  title:    string
  subtitle?: string
  products: ProductSummaryDTO[]
  viewAllHref?: string
  dark?: boolean
  columns?: 2 | 3 | 4
  /**
   * 'grid' — обычная сетка. 'rail' — горизонтальная лента с прокруткой и
   * "примагничиванием" карточек (28.09.2026): раньше ВСЕ четыре товарные
   * секции главной были одинаковыми сетками 4×2 подряд — визуально
   * монотонно, и не было ощущения, что это разные подборки. Лента
   * отличает акцентную секцию (скидки) от остальных без новых
   * зависимостей — это чистый CSS scroll-snap.
   */
  variant?: 'grid' | 'rail'
}

export default function ProductGrid({ title, subtitle, products, viewAllHref, dark = false, columns = 4, variant = 'grid' }: Props) {
  const locale = useLocale()
  const t = useT(locale)

  const colClass = {
    2: 'grid-cols-2 md:grid-cols-2',
    3: 'grid-cols-2 md:grid-cols-3',
    4: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
  }[columns]

  if (products.length === 0) return null

  const linkTone = dark ? 'text-white' : 'text-[var(--black)]'

  return (
    <section className={`py-16 ${dark ? 'bg-[var(--ink)]' : 'bg-[var(--white)]'}`}>
      <div className="wrapper">

        {/* Заголовок без капс-"эйбрау" с золотой чертой (снято 28.09.2026 —
            типовой шаблонный приём, не несущий информации): название
            секции и одна строка пояснения обычным регистром под ним. */}
        <div className="flex items-end justify-between gap-6 mb-8 md:mb-10">
          <div>
            <h2 className={`font-serif text-3xl md:text-4xl font-normal leading-tight ${dark ? 'text-white' : 'text-[var(--black)]'}`}>
              {title}
            </h2>
            {subtitle && (
              <p className={`mt-2 text-sm ${dark ? 'text-white/70' : 'text-[var(--gray)]'}`}>
                {subtitle}
              </p>
            )}
          </div>
          {viewAllHref && (
            <Link href={viewAllHref} className={`hidden md:inline-block flex-shrink-0 text-sm font-medium underline underline-offset-4 decoration-1 transition-opacity hover:opacity-60 ${linkTone}`}>
              {t.home.viewAll}
            </Link>
          )}
        </div>

        {variant === 'rail' ? (
          <div
            role="region"
            aria-label={title}
            className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 -mx-4 px-4 md:-mx-8 md:px-8 lg:-mx-12 lg:px-12 scroll-px-4 md:scroll-px-8 lg:scroll-px-12"
          >
            {products.map((p, i) => (
              <div key={p.id} className="snap-start flex-shrink-0 w-[62%] sm:w-[40%] md:w-[30%] lg:w-[22%]">
                <ProductCard product={p} priority={i < 4} onDark={dark} />
              </div>
            ))}
          </div>
        ) : (
          <div className={`grid ${colClass} gap-x-4 gap-y-10 stagger-children`}>
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 4} onDark={dark} />
            ))}
          </div>
        )}

        {viewAllHref && (
          <div className="mt-10 text-center md:hidden">
            <Link href={viewAllHref} className={dark ? 'btn-outline border-white text-white hover:bg-white hover:text-[var(--ink)]' : 'btn-outline'}>
              {t.home.viewAll}
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}
