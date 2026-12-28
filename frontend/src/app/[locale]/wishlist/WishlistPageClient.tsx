'use client'
import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import { useFavorites } from '@/hooks/useFavorites'
import { useProductsByIds } from '@/hooks/useProducts'
import { useT } from '@/lib/i18n'
import ProductCard from '@/components/ui/ProductCard'

export default function WishlistPageClient() {
  const locale = useLocale()
  const { productIds } = useFavorites()
  const { data: items, isLoading } = useProductsByIds(productIds, locale)
  const t = useT(locale)

  return (
    <div className="min-h-screen bg-[var(--white)]">
      <div className="wrapper py-16">
        <h1 className="font-serif text-3xl font-normal mb-10">{t.nav.wishlist} ({items?.length ?? 0})</h1>

        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="aspect-[3/4] skeleton" />)}
          </div>
        ) : !items || items.length === 0 ? (
          <div className="py-24 text-center">
            <svg className="mx-auto mb-6 text-[var(--gray-border)]" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
            <p className="text-sm text-[var(--gray)] mb-6">{locale === 'ru' ? 'Список желаний пуст' : locale === 'uz' ? 'Sevimlilar ro\'yxati bo\'sh' : 'Your wishlist is empty'}</p>
            <Link href={`/${locale}/catalog`} className="btn-black">{t.nav.catalog}</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10">
            {items.map(p => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </div>
    </div>
  )
}
