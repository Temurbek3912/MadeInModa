'use client'
import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import { useCategories } from '@/hooks/useCategories'
import { useT } from '@/lib/i18n'
import SafeImage from '@/components/ui/SafeImage'

export default function CategoriesSection() {
  const locale = useLocale()
  const { data: categories } = useCategories(locale)
  const t = useT(locale)

  // 10.10.2026: та же причина, что и в Footer.tsx — категория без единого
  // товара технически существует и её страница не падает, но ведёт на
  // пустую витрину. Эта секция вдобавок ПОКАЗЫВАЕТ число товаров прямо на
  // плитке ("0+ товаров" выглядело бы откровенно странно) — фильтруем на
  // входе, а не только скрываем текст.
  const available = (categories ?? []).filter(c => c.productCount > 0)
  if (available.length === 0) return null

  const cats = available.slice().sort((a, b) => a.order - b.order).slice(0, 6)
  const big = cats[0]
  const rest = cats.slice(1)

  return (
    <section className="py-16 bg-[var(--gray-light)]">
      <div className="wrapper">

        <div className="flex items-end justify-between mb-10">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <span className="w-6 h-px bg-[var(--gold)]" />
              <span className="text-2xs font-medium tracking-widest uppercase text-[var(--gold-text)]">
                {locale === 'ru' ? 'Ассортимент' : locale === 'uz' ? 'Assortiment' : 'Shop by'}
              </span>
            </div>
            <h2 className="font-serif text-3xl md:text-4xl font-normal text-[var(--black)]">{t.home.categories}</h2>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">

          <Link
            href={`/${locale}/catalog/${big.slug}`}
            className="group col-span-2 row-span-2 relative overflow-hidden aspect-[3/4] md:aspect-auto rounded-sm
                       shadow-[0_4px_24px_rgba(0,0,0,0.08)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.18)]
                       transition-shadow duration-500"
          >
            <div
              className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-110"
              style={{ minHeight: '380px', background: `linear-gradient(135deg, ${big.colorFrom}, ${big.colorTo})` }}
            />
            {/* 29.10.2026: фото категории (если загружено в админке) вместо иконки; при сбое загрузки
                остаётся цветной фон. Подпись читается за счёт затемнения снизу. */}
            {big.imageUrl ? (
              <SafeImage
                src={big.imageUrl}
                alt=""
                fill
                sizes="(min-width:1024px) 34vw, 100vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                hideOnFail
              />
            ) : (
              <>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.12),transparent_55%)]" />
                <div className="absolute inset-0 flex items-center justify-center text-[130px] opacity-[0.16] select-none
                                transition-transform duration-700 group-hover:scale-110 group-hover:rotate-3">
                  {big.emoji}
                </div>
              </>
            )}
            <div className={`absolute inset-0 bg-gradient-to-t ${big.imageUrl ? 'from-black/60 via-black/0' : 'from-black/55 via-black/5'} to-transparent`} />

            <div className="absolute bottom-0 left-0 right-0 p-7">
              <p className="text-2xs text-white/70 font-medium tracking-widest uppercase mb-2">
                {big.productCount.toLocaleString()}+ {locale === 'ru' ? 'товаров' : locale === 'uz' ? 'mahsulot' : 'items'}
              </p>
              <h3 className="font-serif text-4xl text-white font-normal leading-tight flex items-center gap-2
                              transition-transform duration-300 group-hover:translate-x-1.5">
                {big.name}
                <svg className="w-6 h-6 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300"
                     viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5">
                  <path d="m5 12h14M12 5l7 7-7 7"/>
                </svg>
              </h3>
            </div>
          </Link>

          {rest.map((cat) => (
            <Link
              key={cat.id}
              href={`/${locale}/catalog/${cat.slug}`}
              className="group relative overflow-hidden aspect-square rounded-sm
                         shadow-[0_2px_12px_rgba(0,0,0,0.06)] hover:shadow-[0_8px_28px_rgba(0,0,0,0.16)]
                         transition-shadow duration-400"
            >
              <div
                className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-110"
                style={{ background: `linear-gradient(135deg, ${cat.colorFrom}, ${cat.colorTo})` }}
              />
              {cat.imageUrl ? (
                <SafeImage
                  src={cat.imageUrl}
                  alt=""
                  fill
                  sizes="(min-width:1024px) 17vw, (min-width:768px) 33vw, 50vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  hideOnFail
                />
              ) : (
                <>
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(255,255,255,0.15),transparent_55%)]" />
                  <div className="absolute inset-0 flex items-center justify-center text-6xl opacity-[0.18] select-none
                                  transition-transform duration-500 group-hover:scale-110">
                    {cat.emoji}
                  </div>
                </>
              )}
              <div className={`absolute inset-0 bg-gradient-to-t ${cat.imageUrl ? 'from-black/60' : 'from-black/50'} via-transparent to-transparent`} />

              <div className="absolute bottom-0 left-0 right-0 p-4">
                <h3 className="font-serif text-xl text-white font-normal transition-transform duration-300 group-hover:translate-x-0.5">
                  {cat.name}
                </h3>
                <p className="text-2xs text-white/60 mt-0.5">
                  {cat.productCount.toLocaleString()}+
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
