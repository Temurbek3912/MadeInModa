'use client'
import { useMemo } from 'react'
import HeroSection       from '@/components/home/HeroSection'
import ProductGrid        from '@/components/home/ProductGrid'
import CategoriesSection  from '@/components/home/CategoriesSection'
import StoresSection      from '@/components/home/StoresSection'
import BrandsSection      from '@/components/home/BrandsSection'
import { useLocale } from '@/hooks/useLocale'
import { useT } from '@/lib/i18n'
import { useProducts, useSeasonalCollection } from '@/hooks/useProducts'
import type { ProductSummaryDTO } from '@/core/dto'

const SECTION_SIZE = 8

/**
 * 28.09.2026 — жалоба владельца "на главной разные товары". Причина: четыре
 * секции (сезонная, новинки, скидки, "популярные") делали четыре
 * НЕЗАВИСИМЫХ запроса, и один и тот же товар легко попадал в несколько
 * секций сразу. Хуже того — сортировка `popular` на backend НЕ отличается
 * от `newest` (в `product_repository.py`: "нет поля популярности", всегда
 * по created_at), а `is_trending` при создании товара всегда False — то
 * есть секция "Популярные товары" фактически была копией "Новых поступлений"
 * и называлась так, будто за ней стоит статистика продаж, которой нет.
 *
 * Теперь: пулы берутся один раз, а товары раздаются секциям по очереди —
 * каждый товар показывается на главной максимум в одной секции. Последняя
 * секция честно называется "Ещё в магазине" (остаток каталога), а не
 * "Популярные". Появится реальная статистика — вернуть отдельную секцию.
 */
function distribute(pools: { key: string; items: ProductSummaryDTO[] | null | undefined }[], size: number) {
  const used = new Set<string>()
  const out: Record<string, ProductSummaryDTO[]> = {}
  for (const { key, items } of pools) {
    const picked: ProductSummaryDTO[] = []
    for (const p of items ?? []) {
      if (picked.length >= size) break
      if (used.has(p.id)) continue
      used.add(p.id)
      picked.push(p)
    }
    out[key] = picked
  }
  return out
}

export default function HomePageClient() {
  const locale = useLocale()
  const t = useT(locale)

  // Пулы больше, чем нужно секциям (SECTION_SIZE): если товар уже занят
  // другой секцией, есть из чего добрать замену.
  const { data: newPool, isLoading: newLoading } = useProducts(locale, { isNew: true }, 24)
  const { data: salePool, isLoading: saleLoading } = useProducts(locale, { isSale: true }, 24)
  const { data: restPool, isLoading: restLoading } = useProducts(locale, {}, 40)
  const { products: seasonalPool, season, isLoading: seasonLoading } = useSeasonalCollection(locale, 16)

  const hasSeason = !!season && season !== 'all'

  // Порядок здесь — приоритет "кто первым забирает товар", не порядок на
  // странице: сезонная и скидки — самые узкие подборки, их наполняем в
  // первую очередь, чтобы их не опустошили новинки/остаток.
  const sections = useMemo(
    () => distribute(
      [
        { key: 'seasonal', items: hasSeason ? seasonalPool : [] },
        { key: 'sale', items: salePool },
        { key: 'fresh', items: newPool },
        { key: 'more', items: restPool },
      ],
      SECTION_SIZE,
    ),
    [hasSeason, seasonalPool, salePool, newPool, restPool],
  )

  // "До N%" — по товарам, которые реально показаны в секции, а не
  // захардкоженное "до 50%" (раньше заголовок обещал скидку, которой в
  // каталоге могло не быть).
  // 05.11.2026: пока верхние подборки (сезонная и новинки) не пришли, они не рисуются вовсе — и сразу под первым
  // экраном оказывались «Бренды», «Категории» и подвал; когда подборки появлялись, всё это уезжало вниз (сдвиг
  // макета, CLS 0.04–0.09 на главной). Теперь, пока они грузятся, под первым экраном зарезервирована высота
  // экрана: всё, что ниже, остаётся за пределами видимой области и при появлении товаров ничего не «прыгает».
  // Обе подборки показываются разом, когда загрузились обе: иначе сезонная, пришедшая позже, вставлялась бы НАД
  // уже показанными новинками и сдвигала их (всё это ниже первого экрана — на скорость первого экрана не влияет).
  // Ждём ВСЕ четыре запроса: товары раздаются секциям по очереди (`distribute`), и пока не пришли скидки/остаток,
  // «новинки» могли бы показать товар, который потом уйдёт в «скидки» (карточки подменялись бы на глазах).
  const topLoading = newLoading || seasonLoading || saleLoading || restLoading

  const maxDiscount = Math.max(0, ...sections.sale.map(p => p.maxDiscountPercent ?? 0))
  const saleTitle = maxDiscount > 0 ? t.home.discountsUpTo.replace('{n}', String(maxDiscount)) : t.home.discounts

  return (
    <>
      <HeroSection />

      <div style={topLoading ? { minHeight: '100svh' } : undefined}>
        {!topLoading && (
          <>
            {hasSeason && (
              <ProductGrid
                subtitle={t.home.seasonal[season as 'winter' | 'spring' | 'summer' | 'autumn'].sub}
                title={t.home.seasonal[season as 'winter' | 'spring' | 'summer' | 'autumn'].title}
                products={sections.seasonal}
                viewAllHref={`/${locale}/catalog?season=${season}`}
                columns={4}
              />
            )}

            <ProductGrid
              subtitle={t.home.newSub}
              title={t.home.newArrivals}
              products={sections.fresh}
              viewAllHref={`/${locale}/new`}
              columns={4}
            />
          </>
        )}
      </div>

      <BrandsSection />

      <ProductGrid
        subtitle={t.home.discountsSub}
        title={saleTitle}
        products={sections.sale}
        viewAllHref={`/${locale}/sale`}
        dark={true}
        variant="rail"
      />

      <CategoriesSection />

      <ProductGrid
        subtitle={t.home.moreSub}
        title={t.home.moreTitle}
        products={sections.more}
        viewAllHref={`/${locale}/catalog`}
        columns={4}
      />

      <StoresSection />
    </>
  )
}
