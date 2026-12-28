'use client'
import { useProductsByIds } from '@/hooks/useProducts'
import { useLocale } from '@/hooks/useLocale'
import ProductCard from '@/components/ui/ProductCard'

const TITLES = {
  ru: 'Вы недавно смотрели',
  uz: "Yaqinda ko'rgan mahsulotlaringiz",
  en: 'Recently viewed',
}

interface Props {
  /** Товар текущей страницы исключается — незачем показывать "недавно смотрели" сам себя же. */
  excludeProductId?: string
  productIds: string[]
}

export default function RecentlyViewedSection({ excludeProductId, productIds }: Props) {
  const locale = useLocale()
  const idsToShow = productIds.filter(id => id !== excludeProductId).slice(0, 8)
  const { data: items } = useProductsByIds(idsToShow, locale)

  if (!items || items.length === 0) return null

  return (
    <section className="wrapper py-12 border-t border-[var(--gray-border)]">
      <h2 className="font-serif text-2xl font-normal text-[var(--black)] mb-6">{TITLES[locale]}</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8">
        {items.map(p => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  )
}
