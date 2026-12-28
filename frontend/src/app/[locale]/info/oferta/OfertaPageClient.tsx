'use client'
import { useLocale } from '@/hooks/useLocale'
import InfoPageShell from '@/components/info/InfoPageShell'
import { legalEntityLine, sellerDetailsText, documentsUpdatedText } from '@/lib/legalEntity'

/**
 * 2026-08-02: не существовало вообще. Публичная оферта — это отдельный от
 * политики конфиденциальности документ: не про данные, а про сами условия
 * покупки (что происходит, когда вы нажимаете "оформить заказ"). Для
 * дистанционной торговли в Узбекистане это ожидаемый, а не декоративный
 * документ. Как и PrivacyPageClient.tsx — стартовый шаблон. Реквизиты и дата
 * (30.10.2026) вынесены в `lib/legal-entity.json` — см. `lib/legalEntity.ts`;
 * пока там пусто, остаются пометки [ЗАПОЛНИТЬ]. Перед реальным запуском
 * рекомендуется показать юристу.
 */
export default function OfertaPageClient() {
  const locale = useLocale()

  const copy = {
    ru: {
      eyebrow: 'Покупателям',
      title: 'Публичная оферта',
      updated: documentsUpdatedText('ru'),
      sections: [
        { h: '1. Общие положения', p: `Настоящий документ является публичной офертой Made in Moda (${legalEntityLine('ru')}) и содержит условия договора розничной купли-продажи товаров дистанционным способом. Оформление заказа на сайте означает полное согласие с условиями настоящей оферты.` },
        { h: '2. Предмет договора', p: 'Продавец обязуется передать в собственность покупателя товар, представленный в каталоге сайта на момент оформления заказа, а покупатель обязуется принять и оплатить товар на условиях настоящей оферты.' },
        { h: '3. Оформление заказа', p: 'Заказ оформляется через сайт. После оформления с покупателем связывается менеджер для подтверждения деталей заказа (товар, размер, адрес доставки). Заказ считается подтверждённым после этого согласования.' },
        { h: '4. Отмена заказа', p: 'Отмена оформленного заказа покупателем самостоятельно на сайте не предусмотрена. Для отмены заказа покупателю необходимо связаться с продавцом (контакты — см. страницу «Контакты» или кнопку WhatsApp/Telegram на сайте) либо обратиться в магазин лично.' },
        { h: '5. Цена и оплата', p: 'Цены на сайте указаны в узбекских сумах и включают все применимые налоги. Оплата производится наличными или картой в момент получения заказа (наложенный платёж). Продавец вправе изменять цены до момента подтверждения заказа.' },
        { h: '6. Доставка', p: 'Сроки и способ доставки согласовываются с покупателем при подтверждении заказа. Подробности — на странице «Доставка».' },
        { h: '7. Возврат и обмен', p: 'Условия возврата и обмена товара надлежащего и ненадлежащего качества — на странице «Возврат». Возврат осуществляется в соответствии с законодательством Республики Узбекистан о защите прав потребителей.' },
        { h: '8. Ответственность сторон', p: 'Стороны несут ответственность за неисполнение или ненадлежащее исполнение своих обязательств по настоящей оферте в соответствии с законодательством Республики Узбекистан.' },
        { h: '9. Обработка персональных данных', p: 'Оформляя заказ, покупатель соглашается на обработку своих персональных данных в соответствии с Политикой конфиденциальности.' },
        { h: '10. Реквизиты продавца', p: `${sellerDetailsText('ru')}.` },
      ],
    },
    uz: {
      eyebrow: 'Xaridorlar uchun',
      title: 'Ommaviy oferta',
      updated: documentsUpdatedText('uz'),
      sections: [
        { h: '1. Umumiy qoidalar', p: `Ushbu hujjat Made in Moda (${legalEntityLine('uz')})ning ommaviy oferta bo'lib, tovarlarni masofadan sotib olish shartlarini belgilaydi. Saytda buyurtma berish ushbu oferta shartlariga to'liq rozilikni bildiradi.` },
        { h: "2. Shartnoma predmeti", p: "Sotuvchi buyurtma berish paytida sayt katalogida taqdim etilgan tovarni xaridorga topshirishga, xaridor esa uni qabul qilish va to'lashga majburdir." },
        { h: 'Buyurtma berish', p: "Buyurtma sayt orqali rasmiylashtiriladi. Buyurtmadan so'ng menejer tafsilotlarni tasdiqlash uchun xaridor bilan bog'lanadi." },
        { h: 'Buyurtmani bekor qilish', p: "Xaridor buyurtmani saytda mustaqil bekor qila olmaydi. Buyurtmani bekor qilish uchun sotuvchi bilan bog'lanish kerak («Kontaktlar» sahifasi yoki saytdagi WhatsApp/Telegram tugmasi) yoki do'konga shaxsan murojaat qiling." },
        { h: "Narx va to'lov", p: "Saytdagi narxlar so'mda ko'rsatilgan va barcha soliqlarni o'z ichiga oladi. To'lov buyurtmani olish paytida naqd yoki karta orqali amalga oshiriladi." },
        { h: 'Yetkazib berish', p: "Yetkazib berish muddati va usuli buyurtmani tasdiqlashda kelishiladi — batafsil «Yetkazib berish» sahifasida." },
        { h: "Qaytarish va almashtirish", p: "Tovarni qaytarish va almashtirish shartlari — «Qaytarish» sahifasida, O'zbekiston Respublikasining iste'molchilar huquqlarini himoya qilish to'g'risidagi qonunchiligiga muvofiq." },
        { h: "Tomonlarning javobgarligi", p: "Tomonlar ushbu oferta bo'yicha o'z majburiyatlarini bajarmagan yoki lozim darajada bajarmagan holatlarda O'zbekiston Respublikasi qonunchiligiga muvofiq javobgar bo'ladilar." },
        { h: "Shaxsiy ma'lumotlarni qayta ishlash", p: "Buyurtma berish orqali xaridor shaxsiy ma'lumotlarini Maxfiylik siyosatiga muvofiq qayta ishlashga rozilik bildiradi." },
        { h: "Sotuvchi rekvizitlari", p: `${sellerDetailsText('uz')}.` },
      ],
    },
    en: {
      eyebrow: 'Shopping',
      title: 'Public Offer',
      updated: documentsUpdatedText('en'),
      sections: [
        { h: '1. General provisions', p: `This document is a public offer by Made in Moda (${legalEntityLine('en')}) setting out the terms of a distance retail sale contract. Placing an order on the site constitutes full acceptance of these terms.` },
        { h: '2. Subject of the contract', p: 'The seller undertakes to transfer ownership of the goods shown in the site catalog at the time of order to the buyer, who undertakes to accept and pay for them under these terms.' },
        { h: '3. Placing an order', p: 'Orders are placed through the site. After placing an order, a manager will contact the buyer to confirm order details (item, size, delivery address).' },
        { h: '4. Cancelling an order', p: 'Buyers cannot cancel a placed order themselves on the site. To cancel an order, please contact the seller (see the "Contacts" page or the WhatsApp/Telegram button on the site) or visit the store in person.' },
        { h: '5. Price and payment', p: 'Prices on the site are listed in Uzbek som and include all applicable taxes. Payment is made in cash or by card upon receipt of the order (cash on delivery).' },
        { h: '6. Delivery', p: 'Delivery timing and method are agreed with the buyer when the order is confirmed — see the "Delivery" page for details.' },
        { h: '7. Returns and exchanges', p: 'Terms for returning or exchanging goods are set out on the "Returns" page, in line with consumer protection legislation of the Republic of Uzbekistan.' },
        { h: '8. Liability of the parties', p: 'The parties are liable for failure to perform or improper performance of their obligations under this offer in accordance with the legislation of the Republic of Uzbekistan.' },
        { h: '9. Processing of personal data', p: 'By placing an order, the buyer consents to the processing of their personal data in accordance with the Privacy Policy.' },
        { h: "10. Seller's details", p: `${sellerDetailsText('en')}.` },
      ],
    },
  }[locale]

  return (
    <InfoPageShell eyebrow={copy.eyebrow} title={copy.title}>
      <p className="text-2xs text-[var(--gray)] -mt-6">{copy.updated}</p>
      {copy.sections.map(s => (
        <div key={s.h}>
          <h2 className="font-serif text-2xl font-normal text-[var(--black)] mb-3">{s.h}</h2>
          <p className="text-sm text-[var(--gray)] leading-relaxed">{s.p}</p>
        </div>
      ))}
    </InfoPageShell>
  )
}
