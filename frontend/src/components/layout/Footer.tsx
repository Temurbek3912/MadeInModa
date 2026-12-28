'use client'
import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import { useT } from '@/lib/i18n'
import { useCategories } from '@/hooks/useCategories'
import Logo from '@/components/ui/Logo'

export default function Footer() {
  const locale = useLocale()
  const t = useT(locale)
  /* 11.09.2026: то же самое, что уже было исправлено в HeroSection.tsx
     06.09.2026 — застывший "© 2025" вместо текущего года. Заодно, раз уж
     правил соседний текст в этом файле. */
  const year = new Date().getFullYear()

  /* 23.09.2026: раньше здесь был захардкожен список из шести конкретных
     категорий (dresses/jackets/jeans/shoes/bags/accessories) — слуги
     демо-набора seedData.ts. Пока витрина заполнена демо-данными, слуги
     совпадали и ссылки работали, но это чистое совпадение: как только
     владелец завёл свои категории (не демо) — ссылки в футере вели на
     несуществующие /catalog/<slug>, ровно то, о чём он написал ("таких
     категорий я не создавал"). Тянем реальные категории из API/локального
     репозитория, как и весь остальной сайт.

     10.10.2026 — продолжение той же жалобы: категории теперь всегда
     реальные (существуют в БД), но список ВСЕХ категорий — не то же самое,
     что список категорий, которые стоит показывать в футере. Категория
     может существовать (владелец создал её, или она осталась от demo-
     сида) и при этом не иметь ни одного товара — ссылка на неё технически
     рабочая (страница `/catalog/<slug>` существует и не падает), но ведёт
     на пустую витрину, что для покупателя выглядит как сломанный сайт.
     Отфильтровываем по `productCount > 0` — в футере остаются только
     категории, куда действительно есть что показать. Как только владелец
     добавит первый товар в категорию, она сама появится в футере — ничего
     вручную включать/выключать не нужно. */
  const { data: categories } = useCategories(locale)
  const footerCategories = (categories ?? [])
    .filter(c => c.productCount > 0)
    .slice()
    .sort((a, b) => a.order - b.order)
    .slice(0, 6)

  const cols = [
    {
      title: t.nav.catalog,
      links: footerCategories.map(c => ({ label: c.name, href: `/${locale}/catalog/${c.slug}` })),
    },
    {
      title: locale === 'ru' ? 'Покупателям' : locale === 'uz' ? 'Xaridorlar uchun' : 'Shopping',
      links: [
        { label: locale === 'ru' ? 'Оплата' : locale === 'uz' ? 'To\'lov' : 'Payment', href: `/${locale}/info/payment` },
        { label: locale === 'ru' ? 'Доставка' : locale === 'uz' ? 'Yetkazib berish' : 'Delivery', href: `/${locale}/info/delivery` },
        { label: locale === 'ru' ? 'Возврат' : locale === 'uz' ? 'Qaytarish' : 'Returns', href: `/${locale}/info/returns` },
        { label: locale === 'ru' ? 'Размерная сетка' : locale === 'uz' ? 'O\'lcham jadvali' : 'Size Guide', href: `/${locale}/info/size-guide` },
        { label: locale === 'ru' ? 'Отследить заказ' : locale === 'uz' ? 'Buyurtmani kuzatish' : 'Track Order', href: `/${locale}/track` },
        { label: locale === 'ru' ? 'Публичная оферта' : locale === 'uz' ? 'Ommaviy oferta' : 'Public Offer', href: `/${locale}/info/oferta` },
        { label: locale === 'ru' ? 'Политика конфиденциальности' : locale === 'uz' ? 'Maxfiylik siyosati' : 'Privacy Policy', href: `/${locale}/info/privacy` },
      ],
    },
    {
      title: locale === 'ru' ? 'Компания' : locale === 'uz' ? 'Kompaniya' : 'Company',
      links: [
        { label: t.nav.about,  href: `/${locale}/about` },
        { label: t.nav.stores, href: `/${locale}/stores` },
      ],
    },
  ]

  return (
    <footer className="bg-[var(--ink)] text-white">
      <div className="wrapper py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">

          <div>
            {/* 06.11.2026: настоящий логотип (девушка + слово), вариант для тёмной подложки — подвал `--ink` тёмный в обеих темах */}
            <Logo variant="lockup" background="dark" className="w-[200px] mb-3 -ml-1" />
            <div className="text-2xs tracking-[0.3em] text-[var(--gold)] mb-5">FERGANA · UZBEKISTAN</div>
            <p className="text-xs text-white/50 leading-relaxed mb-6 max-w-xs">
              {locale === 'ru'
                ? 'Женская мода для тех, кто ценит стиль. Два магазина в Фергане — одежда, обувь и аксессуары.'
                : locale === 'uz'
                ? 'Uslubni qadrlaydigan ayollar uchun moda. Farg\'onada ikkita do\'kon — kiyim, poyabzal va aksessuarlar.'
                : 'Women\'s fashion for those who value style. Two stores in Fergana — clothing, shoes and accessories.'}
            </p>
            <div className="flex gap-3">
              {[
                { label: 'Instagram', href: 'https://instagram.com/made_in_moda.fergana.sum', icon: (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="2" y="2" width="20" height="20" rx="5"/>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                  </svg>
                )},
                // Telegram-иконка временно убрана (2026-07): вела на несуществующий
                // публичный канал (href="#"). У бота для уведомлений персоналу
                // (фаза 2 бэклога, п.7) нет отношения к публичному каналу для
                // покупателей — если/когда появится настоящий публичный канал,
                // вернуть сюда одну запись с реальной ссылкой.
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="w-8 h-8 border border-white/20 flex items-center justify-center text-white/50 hover:text-white hover:border-white transition-all duration-200"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {cols.filter(col => col.links.length > 0).map((col) => (
            <div key={col.title}>
              {/* h2, не h4: после h1 страницы заголовок четвёртого уровня нарушает порядок
                  (проверка доступности). Вид тот же — глобально h1–h4 стилизованы одинаково. */}
              <h2 className="text-2xs font-medium tracking-widest uppercase text-white mb-5">{col.title}</h2>
              <ul className="space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-xs text-white/50 hover:text-white transition-colors duration-200">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-2xs text-white/50">
          <span>© {year} Made in Moda. {locale === 'ru' ? 'Все права защищены.' : locale === 'uz' ? 'Barcha huquqlar himoyalangan.' : 'All rights reserved.'}</span>
          <span className="tracking-widest">MADEINMODA.UZ</span>
        </div>
      </div>
    </footer>
  )
}
