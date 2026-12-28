'use client'
import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import InfoPageShell from '@/components/info/InfoPageShell'

export default function PaymentPageClient() {
  const locale = useLocale()

  const copy = {
    ru: {
      eyebrow: 'Покупателям', title: 'Оплата',
      p1h: 'Наличными или картой при получении',
      p1: 'После оформления заказа на сайте наш менеджер свяжется с вами для подтверждения деталей. Оплата производится наличными или банковской картой в момент получения заказа — в магазине или курьеру.',
      p2h: 'Онлайн-оплата',
      p2: 'Онлайн-оплата картой (Payme, Click) пока недоступна на сайте — мы работаем над её подключением. Актуальный способ оплаты — при получении заказа.',
      p3h: 'Цены',
      p3: 'Все цены на сайте указаны в узбекских сумах (UZS) и включают все налоги.',
      link: 'Как оформить заказ',
    },
    uz: {
      eyebrow: 'Xaridorlar uchun', title: "To'lov",
      p1h: "Olishda naqd yoki karta orqali",
      p1: "Saytda buyurtma rasmiylashtirilgach, menejerimiz tafsilotlarni tasdiqlash uchun siz bilan bog'lanadi. To'lov buyurtmani olish paytida — do'konda yoki kuryerga — naqd pul yoki bank kartasi orqali amalga oshiriladi.",
      p2h: "Onlayn to'lov",
      p2: "Karta orqali onlayn to'lov (Payme, Click) hozircha saytda mavjud emas — biz uni ulash ustida ishlamoqdamiz. Hozirda to'lov faqat buyurtmani olishda amalga oshiriladi.",
      p3h: 'Narxlar',
      p3: "Saytdagi barcha narxlar so'mda (UZS) ko'rsatilgan va barcha soliqlarni o'z ichiga oladi.",
      link: 'Buyurtma qanday rasmiylashtiriladi',
    },
    en: {
      eyebrow: 'Shopping', title: 'Payment',
      p1h: 'Cash or card on delivery/pickup',
      p1: 'After placing an order on the site, our manager will contact you to confirm the details. Payment is made in cash or by bank card at the moment you receive your order — in-store or from the courier.',
      p2h: 'Online payment',
      p2: "Online card payment (Payme, Click) isn't available on the site yet — we're working on adding it. For now, payment is made on delivery/pickup.",
      p3h: 'Prices',
      p3: 'All prices on the site are listed in Uzbek som (UZS) and include all taxes.',
      link: 'How checkout works',
    },
  }[locale]

  return (
    <InfoPageShell eyebrow={copy.eyebrow} title={copy.title}>
      <div>
        <h2 className="font-serif text-2xl font-normal text-[var(--black)] mb-3">{copy.p1h}</h2>
        <p className="text-sm text-[var(--gray)] leading-relaxed">{copy.p1}</p>
      </div>
      <div>
        <h2 className="font-serif text-2xl font-normal text-[var(--black)] mb-3">{copy.p2h}</h2>
        <p className="text-sm text-[var(--gray)] leading-relaxed">{copy.p2}</p>
      </div>
      <div>
        <h2 className="font-serif text-2xl font-normal text-[var(--black)] mb-3">{copy.p3h}</h2>
        <p className="text-sm text-[var(--gray)] leading-relaxed">{copy.p3}</p>
      </div>
      <Link href={`/${locale}/info/delivery`} className="inline-block text-xs tracking-wider uppercase underline underline-offset-4 text-[var(--black)] hover:text-[var(--gold-text)] transition-colors">
        {copy.link}
      </Link>
    </InfoPageShell>
  )
}
