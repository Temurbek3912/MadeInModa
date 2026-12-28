'use client'
import { useCatalogFacets } from '@/hooks/useProducts'

/**
 * 2026-07, фаза 1 п.5 бэклога: раньше показывала захардкоженный demo-список
 * (включавший тестовые бренды вроде ZARA/H&M) — теперь реальные бренды из
 * каталога. Если товаров ещё нет вообще — просто ничего не рендерит,
 * лучше пустая секция, чем фейковые бренды на главной странице реального
 * магазина.
 */
export default function BrandsSection() {
  const { data: facets } = useCatalogFacets()
  const brands = facets?.brands ?? []
  if (brands.length === 0) return null

  const doubled = [...brands, ...brands]

  return (
    <section className="py-12 bg-[var(--white)] border-y border-[var(--gray-border)] overflow-hidden">
      <div className="ticker-wrap">
        <div className="ticker-inner">
          {doubled.map((brand, i) => (
            <div key={i} className="inline-flex items-center">
              <span className="px-10 text-xs font-medium tracking-[0.3em] uppercase text-[var(--gray)] hover:text-[var(--black)] transition-colors duration-200 cursor-default whitespace-nowrap">
                {brand}
              </span>
              <span className="w-1 h-1 rounded-full bg-[var(--gray-border)]" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
