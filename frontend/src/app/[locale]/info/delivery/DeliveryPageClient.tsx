'use client'
import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import InfoPageShell from '@/components/info/InfoPageShell'

export default function DeliveryPageClient() {
  const locale = useLocale()

  const copy = {
    ru: {
      eyebrow: 'Покупателям', title: 'Доставка',
      p1h: 'Доставка по Фергане',
      p1: 'После оформления заказа менеджер свяжется с вами по указанному телефону, чтобы согласовать точное время и стоимость доставки.',
      p2h: 'Самовывоз из магазина',
      p2: 'Вы можете забрать заказ самостоятельно в любом из наших 2 магазинов в Фергане — точные адреса и часы работы на странице «Магазины».',
      p3h: 'Другие города',
      p3: 'Если вы находитесь за пределами Ферганы — напишите нам, менеджер уточнит возможность и стоимость доставки в ваш город.',
      link: 'Адреса магазинов',
    },
    uz: {
      eyebrow: 'Xaridorlar uchun', title: 'Yetkazib berish',
      p1h: "Farg'ona bo'ylab yetkazib berish",
      p1: "Buyurtma rasmiylashtirilgach, menejer siz ko'rsatgan telefon raqami orqali bog'lanib, aniq vaqt va yetkazib berish narxini kelishadi.",
      p2h: "Do'kondan olib ketish",
      p2: "Buyurtmani Farg'onadagi 2 ta do'konimizdan birida o'zingiz olib ketishingiz mumkin — aniq manzillar va ish vaqti «Do'konlar» sahifasida.",
      p3h: 'Boshqa shaharlar',
      p3: "Agar Farg'onadan tashqarida bo'lsangiz — bizga yozing, menejer sizning shahringizga yetkazib berish imkoniyati va narxini aniqlaydi.",
      link: "Do'konlar manzili",
    },
    en: {
      eyebrow: 'Shopping', title: 'Delivery',
      p1h: 'Delivery within Fergana',
      p1: "After you place an order, our manager will call the phone number you provided to confirm the exact time and delivery cost.",
      p2h: 'In-store pickup',
      p2: 'You can pick up your order in person at either of our 2 stores in Fergana — see the Stores page for exact addresses and hours.',
      p3h: 'Other cities',
      p3: "If you're outside Fergana — reach out to us and our manager will confirm whether delivery to your city is possible and its cost.",
      link: 'Store addresses',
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
      <Link href={`/${locale}/stores`} className="inline-block text-xs tracking-wider uppercase underline underline-offset-4 text-[var(--black)] hover:text-[var(--gold-text)] transition-colors">
        {copy.link}
      </Link>
    </InfoPageShell>
  )
}
