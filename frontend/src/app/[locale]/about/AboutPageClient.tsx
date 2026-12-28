'use client'
import { useLocale } from '@/hooks/useLocale'

export default function AboutPageClient() {
  const locale = useLocale()

  return (
    <div className="min-h-screen bg-[var(--white)]">
      <div className="wrapper py-16">

        <div className="mb-12 max-w-2xl">
          <div className="flex items-center gap-3 mb-4">
            <span className="w-6 h-px bg-[var(--gold)]" />
            <span className="text-2xs font-medium tracking-widest uppercase text-[var(--gold-text)]">
              {locale === 'ru' ? 'Наша история' : locale === 'uz' ? 'Bizning tariximiz' : 'Our Story'}
            </span>
          </div>
          <h1 className="font-serif text-4xl md:text-5xl font-normal mb-6">
            {locale === 'ru' ? 'О бренде Made in Moda' : locale === 'uz' ? 'Made in Moda haqida' : 'About Made in Moda'}
          </h1>
          <p className="text-sm text-[var(--gray)] leading-relaxed">
            {locale === 'ru'
              ? 'Made in Moda — женский магазин одежды в Фергане. Мы начали с одной небольшой точки и выросли до двух магазинов, предлагая стильную одежду, обувь и аксессуары от ведущих брендов для женщин, которые ценят качество и актуальные тренды.'
              : locale === 'uz'
              ? 'Made in Moda — Farg\'onadagi ayollar kiyim do\'koni. Biz bitta kichik nuqtadan boshlab, ikkita do\'konga o\'sib chiqdik, sifat va zamonaviy trendlarni qadrlaydigan ayollar uchun nufuzli brendlardan zamonaviy kiyim, poyabzal va aksessuarlar taklif qilamiz.'
              : 'Made in Moda is a women\'s clothing store in Fergana. We started from one small location and grew to two stores, offering stylish clothing, shoes, and accessories from leading brands for women who value quality and current trends.'}
          </p>
        </div>

        {/* 30.10.2026: убраны «10 000+ товаров» и «50+ брендов» — цифры не подтверждались ничем
            (в витрине десятки товаров); на сайте магазина ложная цифра хуже её отсутствия.
            Остались только проверяемые факты (магазины и часы — те же данные, что на странице
            «Магазины»). Появятся реальные цифры — добавь плитку, сетка подстроится. */}
        <div className="grid grid-cols-2 gap-4 sm:gap-6 mb-16 max-w-2xl">
          {[
            { num: '2', label: locale === 'ru' ? 'Магазина в Фергане' : locale === 'uz' ? 'Farg\'onada do\'kon' : 'Stores in Fergana' },
            { num: '10–20', label: locale === 'ru' ? 'Работаем ежедневно' : locale === 'uz' ? 'Har kuni ochiqmiz' : 'Open every day' },
          ].map(stat => (
            <div key={stat.label} className="border border-[var(--gray-border)] p-5 sm:p-8 text-center">
              <p className="font-serif text-4xl font-normal text-[var(--rose)] mb-2">{stat.num}</p>
              <p className="text-xs text-[var(--gray)] tracking-wide">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="max-w-2xl">
          <h2 className="font-serif text-2xl font-normal mb-4">
            {locale === 'ru' ? 'Следите за нами' : locale === 'uz' ? 'Bizni kuzatib boring' : 'Follow Us'}
          </h2>
          <p className="text-sm text-[var(--gray)] leading-relaxed mb-6">
            {locale === 'ru'
              ? 'Новинки, акции и закулисье магазина — в нашем Instagram.'
              : locale === 'uz'
              ? 'Yangiliklar, aksiyalar va do\'kon kulisi — Instagram\'imizda.'
              : 'New arrivals, sales, and behind the scenes — on our Instagram.'}
          </p>
          <a
            href="https://instagram.com/made_in_moda.fergana.sum"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline inline-flex"
          >
            @made_in_moda.fergana.sum
          </a>
        </div>
      </div>
    </div>
  )
}
