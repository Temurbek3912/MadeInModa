'use client'
import { useLocale } from '@/hooks/useLocale'
import InfoPageShell from '@/components/info/InfoPageShell'
import { legalEntityLine, privacyContactText, documentsUpdatedText } from '@/lib/legalEntity'

/**
 * 2026-08-02: такой страницы не существовало вообще — для интернет-магазина
 * с оплатой при получении и входом через Google это не формальность:
 * (1) Google требует ссылку на политику конфиденциальности для приложений
 *     с входом через Google (см. GoogleSignInButton.tsx);
 * (2) закон Республики Узбекистан «Об электронной коммерции» и «О
 *     персональных данных» требуют публично разместить, какие данные
 *     собираются и как используются.
 *
 * ВАЖНО: это стартовый шаблон, написанный по общим принципам (какие данные
 * есть на сайте — из кода, а не предположений). Название юрлица, адрес,
 * контакты и дата — НЕ в этом файле: 30.10.2026 они вынесены в
 * `lib/legal-entity.json` (одно место на три языка и две страницы, см.
 * `lib/legalEntity.ts`); пока там пусто, на странице остаются пометки
 * [ЗАПОЛНИТЬ]. Перед реальным запуском рекомендуется показать юристу — это
 * не заменяет юридическую консультацию, а даёт с чего начать.
 */
export default function PrivacyPageClient() {
  const locale = useLocale()

  const copy = {
    ru: {
      eyebrow: 'Покупателям',
      title: 'Политика конфиденциальности',
      updated: documentsUpdatedText('ru'),
      sections: [
        {
          h: 'Кто мы',
          p: `Made in Moda (${legalEntityLine('ru')}) — оператор персональных данных, обрабатываемых через этот сайт.`,
        },
        {
          h: 'Какие данные мы собираем',
          p: 'При оформлении заказа: имя, номер телефона, адрес доставки, содержимое заказа. При входе через Google: имя, адрес электронной почты и фото профиля, которые Google передаёт нам с вашего согласия. При использовании сайта: обезличенные данные о посещениях через Google Analytics и Яндекс.Метрику (страницы, устройство, примерное местоположение по IP) — только если эти счётчики включены на сайте.',
        },
        {
          h: 'Как мы используем данные',
          p: 'Для оформления и доставки заказа, связи с вами по заказу (в том числе через Telegram-уведомления), улучшения работы сайта на основе обезличенной аналитики. Мы не продаём и не передаём ваши персональные данные третьим лицам для маркетинга.',
        },
        {
          h: 'Кому передаются данные',
          p: 'Курьеру/магазину — для доставки заказа. Google — при входе через Google-аккаунт, в соответствии с политикой конфиденциальности Google. В будущем, при подключении онлайн-оплаты — платёжной системе (Payme/Click), только в объёме, необходимом для проведения платежа.',
        },
        {
          h: 'Отмена заказа',
          p: 'Самостоятельно отменить оформленный заказ на сайте нельзя. Чтобы отменить заказ, свяжитесь с нами (см. контакты ниже или кнопку WhatsApp/Telegram на сайте) или обратитесь в магазин лично.',
        },
        {
          h: 'Файлы cookie',
          p: 'Сайт использует cookie для работы корзины и запоминания выбранного языка/темы, а также (если включено) для аналитики посещаемости. Вы можете ограничить использование cookie в настройках браузера — это может повлиять на работу корзины.',
        },
        {
          h: 'Хранение и защита данных',
          p: 'Данные хранятся на защищённых серверах, доступ к панели администратора ограничен сотрудникам по ролям и требует входа с паролем. Пароли хранятся в необратимо хешированном виде.',
        },
        {
          h: 'Ваши права',
          p: 'Вы можете запросить у нас информацию о том, какие ваши данные хранятся, потребовать их исправления или удаления — напишите нам по контактам ниже.',
        },
        {
          h: 'Контакты',
          p: `По вопросам обработки персональных данных: ${privacyContactText('ru')}.`,
        },
      ],
    },
    uz: {
      eyebrow: 'Xaridorlar uchun',
      title: 'Maxfiylik siyosati',
      updated: documentsUpdatedText('uz'),
      sections: [
        { h: 'Biz kimmiz', p: `Made in Moda (${legalEntityLine('uz')}) — ushbu sayt orqali qayta ishlanadigan shaxsiy ma'lumotlar operatori.` },
        { h: "Qanday ma'lumotlarni to'playmiz", p: "Buyurtma berishda: ism, telefon raqami, yetkazib berish manzili, buyurtma tarkibi. Google orqali kirishda: ism, elektron pochta va profil surati. Saytdan foydalanishda: Google Analytics va Yandex.Metrika orqali anonim tashrif ma'lumotlari (agar yoqilgan bo'lsa)." },
        { h: "Ma'lumotlardan qanday foydalanamiz", p: "Buyurtmani rasmiylashtirish va yetkazib berish, siz bilan bog'lanish (shu jumladan Telegram orqali), saytni yaxshilash uchun. Shaxsiy ma'lumotlaringizni marketing maqsadida uchinchi shaxslarga sotmaymiz." },
        { h: "Kimlarga uzatiladi", p: "Kuryer/do'konga — yetkazib berish uchun. Google'ga — Google orqali kirishda. Kelajakda onlayn to'lov ulanganda — to'lov tizimiga (Payme/Click), faqat to'lov uchun zarur hajmda." },
        { h: 'Buyurtmani bekor qilish', p: "Saytda rasmiylashtirilgan buyurtmani mustaqil bekor qilib bo'lmaydi. Buyurtmani bekor qilish uchun biz bilan bog'laning (quyidagi kontaktlar yoki saytdagi WhatsApp/Telegram tugmasi) yoki do'konga shaxsan murojaat qiling." },
        { h: 'Cookie fayllari', p: "Sayt savat ishlashi va til/tema tanlovini eslab qolish uchun cookie fayllardan foydalanadi. Brauzer sozlamalarida cookie'larni cheklashingiz mumkin." },
        { h: "Ma'lumotlarni saqlash va himoya qilish", p: "Ma'lumotlar himoyalangan serverlarda saqlanadi, admin-panelga kirish xodimlar uchun rollar bo'yicha cheklangan." },
        { h: 'Sizning huquqlaringiz', p: "Qanday ma'lumotlaringiz saqlanayotganini so'rashingiz, ularni tuzatish yoki o'chirishni talab qilishingiz mumkin — quyidagi kontaktlar orqali yozing." },
        { h: 'Kontaktlar', p: `Shaxsiy ma'lumotlarni qayta ishlash bo'yicha savollar: ${privacyContactText('uz')}.` },
      ],
    },
    en: {
      eyebrow: 'Shopping',
      title: 'Privacy Policy',
      updated: documentsUpdatedText('en'),
      sections: [
        { h: 'Who we are', p: `Made in Moda (${legalEntityLine('en')}) is the data controller for personal data processed through this site.` },
        { h: 'What data we collect', p: 'When you place an order: name, phone number, delivery address, order contents. When you sign in with Google: name, email address, and profile photo, shared with your consent. While using the site: anonymized visit data via Google Analytics and Yandex.Metrica (pages viewed, device, approximate location by IP), only if these are enabled.' },
        { h: 'How we use your data', p: 'To process and deliver your order, to contact you about it (including via Telegram notifications), and to improve the site using anonymized analytics. We do not sell your personal data to third parties for marketing.' },
        { h: 'Who we share it with', p: "The courier/store, to deliver your order. Google, when you sign in with your Google account. In future, once online payment is enabled, the payment provider (Payme/Click), only to the extent needed to process payment." },
        { h: 'Cancelling an order', p: 'Orders placed on the site cannot be cancelled by yourself. To cancel an order, please contact us (see contacts below or the WhatsApp/Telegram button on the site) or visit the store in person.' },
        { h: 'Cookies', p: 'The site uses cookies for cart functionality and to remember your language/theme preference, and (if enabled) for visit analytics. You can restrict cookies in your browser settings; this may affect cart functionality.' },
        { h: 'Data storage and security', p: 'Data is stored on secured servers; admin panel access is role-restricted to staff and requires a password login. Passwords are stored irreversibly hashed.' },
        { h: 'Your rights', p: 'You may ask us what data we hold about you, and request correction or deletion — contact us using the details below.' },
        { h: 'Contact', p: `For questions about personal data processing: ${privacyContactText('en')}.` },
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
