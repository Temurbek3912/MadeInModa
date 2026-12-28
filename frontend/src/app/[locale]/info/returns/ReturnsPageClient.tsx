'use client'
import { useLocale } from '@/hooks/useLocale'
import InfoPageShell from '@/components/info/InfoPageShell'

export default function ReturnsPageClient() {
  const locale = useLocale()

  const copy = {
    ru: {
      eyebrow: 'Покупателям', title: 'Возврат и обмен',
      p1h: 'Срок возврата и обмена',
      p1: 'Вы можете вернуть или обменять товар в течение 14 дней с момента получения заказа, если он не был в использовании, сохранены бирки и товарный вид.',
      p2h: 'Не подошёл размер?',
      p2: 'Мы обменяем товар на другой размер или цвет, если нужный вариант есть в наличии — это можно оформить в магазине или через менеджера.',
      p3h: 'Как оформить возврат',
      p3: 'Свяжитесь с менеджером по телефону или в магазине — уточним детали и оформим возврат или обмен.',
      p4h: 'Деньги за возврат',
      p4: 'При возврате оплаченного товара деньги возвращаются тем же способом, которым была произведена оплата.',
    },
    uz: {
      eyebrow: 'Xaridorlar uchun', title: 'Qaytarish va almashtirish',
      p1h: 'Qaytarish va almashtirish muddati',
      p1: "Buyurtmani olgan kundan boshlab 14 kun ichida mahsulotni qaytarishingiz yoki almashtirishingiz mumkin, agar u ishlatilmagan bo'lsa va yorliqlari hamda tovar ko'rinishi saqlangan bo'lsa.",
      p2h: "O'lcham to'g'ri kelmadimi?",
      p2: "Agar kerakli variant mavjud bo'lsa, mahsulotni boshqa o'lcham yoki rangga almashtiramiz — buni do'konda yoki menejer orqali rasmiylashtirish mumkin.",
      p3h: 'Qaytarishni qanday rasmiylashtirish mumkin',
      p3: "Menejer bilan telefon orqali yoki do'konda bog'laning — tafsilotlarni aniqlab, qaytarish yoki almashtirishni rasmiylashtiramiz.",
      p4h: 'Pulni qaytarish',
      p4: "To'langan mahsulot qaytarilganda, pul xuddi shu usulda qaytariladi, qanday usulda to'lov qilingan bo'lsa.",
    },
    en: {
      eyebrow: 'Shopping', title: 'Returns & Exchanges',
      p1h: 'Return and exchange window',
      p1: 'You can return or exchange an item within 14 days of receiving your order, as long as it hasn\'t been worn and tags and original condition are intact.',
      p2h: "Wrong size?",
      p2: "We'll exchange the item for a different size or color if it's in stock — this can be arranged in-store or through our manager.",
      p3h: 'How to request a return',
      p3: 'Contact our manager by phone or visit the store — we\'ll confirm the details and process the return or exchange.',
      p4h: 'Refunds',
      p4: 'Refunds for paid orders are issued using the same payment method that was originally used.',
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
      <div>
        <h2 className="font-serif text-2xl font-normal text-[var(--black)] mb-3">{copy.p4h}</h2>
        <p className="text-sm text-[var(--gray)] leading-relaxed">{copy.p4}</p>
      </div>
    </InfoPageShell>
  )
}
