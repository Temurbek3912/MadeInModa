import type { Locale } from '@/core/domain'

export const translations = {
  ru: {
    nav: {
      women: 'Женщины', new: 'Новинки', sale: 'Скидки', catalog: 'Каталог',
      about: 'О нас', stores: 'Магазины', search: 'Поиск', wishlist: 'Избранное',
      cart: 'Корзина', account: 'Кабинет', login: 'Войти', logout: 'Выйти',
    },
    categories: {
      dresses: 'Платья', jackets: 'Жакеты', jeans: 'Джинсы', shoes: 'Обувь',
      bags: 'Сумки', accessories: 'Аксессуары', tops: 'Топы', skirts: 'Юбки', coats: 'Пальто',
    },
    product: {
      addToCart: 'В корзину', addToWishlist: 'В избранное', size: 'Размер', color: 'Цвет',
      inStock: 'В наличии', outOfStock: 'Нет в наличии', new: 'Новинка', sale: 'Скидка',
      trending: 'Тренд', similarProducts: 'Похожие товары', alsoBought: 'Также покупают с этим', description: 'Описание',
      composition: 'Состав', care: 'Уход',
      reviews: 'Отзывы покупателей', reviewsWord: 'отзывов', noReviews: 'Отзывов пока нет',
      writeReview: 'Написать отзыв', yourRating: 'Ваша оценка', yourName: 'Ваше имя',
      yourReview: 'Ваш отзыв', submitReview: 'Отправить отзыв',
      reviewSubmitted: 'Спасибо! Ваш отзыв отправлен и появится после проверки.',
    },
    cart: {
      title: 'Корзина', empty: 'Корзина пуста', subtotal: 'Итого', checkout: 'Оформить заказ',
      remove: 'Удалить', qty: 'Кол-во',
      delivery_notice: 'После подтверждения заказа наш менеджер свяжется с вами для уточнения способа доставки через сторонние службы.',
      reserve_notice: 'Товары резервируются только после оплаты.',
    },
    checkout: {
      title: 'Оформление заказа', name: 'Имя и фамилия', email: 'Электронная почта',
      phone: 'Телефон', comment: 'Комментарий к заказу', submit: 'Подтвердить заказ',
      couponCode: 'Промокод', couponPlaceholder: 'Введите код', couponApply: 'Применить',
      couponRemove: 'Удалить', discount: 'Скидка', total: 'К оплате',
      deliveryAddressTitle: 'Адрес доставки', deliveryCity: 'Город', deliveryStreet: 'Улица',
      deliveryBuilding: 'Дом', deliveryApartment: 'Кв. / офис (необязательно)',
      deliveryLandmark: 'Ориентир (необязательно)', deliveryLandmarkPlaceholder: 'Например: рядом с рынком, синие ворота',
    },
    filters: {
      title: 'Фильтры', clear: 'Сбросить', apply: 'Применить', sort: 'Сортировка',
      newest: 'Новинки', priceAsc: 'Цена: низкая', priceDesc: 'Цена: высокая',
      popular: 'Популярные', price: 'Цена', priceFrom: 'От', priceTo: 'До', brand: 'Бренд', size: 'Размер',
      color: 'Цвет', season: 'Сезон', inStock: 'В наличии',
    },
    seasons: {
      all: 'Все сезоны', spring: 'Весна', summer: 'Лето', autumn: 'Осень', winter: 'Зима',
    },
    home: {
      // 23.10.2026: на первом экране больше нет текста — остался ТОЛЬКО скрытый
      // (sr-only) h1 = heroTitle и подпись к фото = heroImageAlt. Ключи
      // heroCta/heroSale/heroSubtitle удалены вместе с кнопками и подзаголовком.
      heroTitle: 'Мода, рождённая в Фергане',
      heroImageAlt: 'Made in Moda — женская одежда из Ферганы',
      newArrivals: 'Новые поступления', discounts: 'Скидки', trending: 'Тренды',
      categories: 'Категории', ourStores: 'Наши магазины', latestNews: 'Новости', viewAll: 'Смотреть все',
      newSub: 'Только что поступили', discountsSub: 'Специальные цены', discountsUpTo: 'Скидки до {n}%',
      moreTitle: 'Ещё в магазине', moreSub: 'Остальное из каталога',
      seasonal: {
        winter: { title: 'Зимняя подборка', sub: 'Тепло и стильно' },
        spring: { title: 'Весенняя подборка', sub: 'Время лёгких образов' },
        summer: { title: 'Летняя подборка', sub: 'Для жарких дней' },
        autumn: { title: 'Осенняя подборка', sub: 'Уютный сезон' },
      },
    },
    stores: {
      store1Name: 'Магазин ЦУМ', store1Addr: 'г. Фергана, ул. Мустакиллик 13, Старый ЦУМ, 2 этаж, магазин 20',
      store2Name: 'Магазин Т.Центр', store2Addr: 'г. Фергана, ТЦ «Т.Центр», 1 этаж',
      hours: 'Пн–Вс: 10:00 – 20:00', openNow: 'Открыто', directions: 'Как добраться',
    },
    track: {
      title: 'Отследить заказ',
      subtitle: 'Введите номер заказа и телефон — точно так же, как указывали при оформлении.',
      orderNumber: 'Номер заказа', orderNumberPlaceholder: 'Например, #1042',
      phone: 'Телефон', phonePlaceholder: 'Как при оформлении заказа',
      submit: 'Найти заказ', searching: 'Ищем...',
      notFound: 'Заказ не найден. Проверьте номер и телефон — они должны совпадать с указанными при оформлении.',
      searchAnother: 'Найти другой заказ', orderedOn: 'Оформлен', items: 'Товары',
      total: 'Итого', discount: 'Скидка', status: 'Статус',
      statusLabels: {
        pending: 'Ожидает подтверждения', confirmed: 'Подтверждён', processing: 'В работе',
        ready: 'Готов к выдаче', delivered: 'Доставлен', cancelled: 'Отменён',
      },
    },
    account: { orders: 'Мои заказы', wishlist: 'Избранное', profile: 'Профиль', settings: 'Настройки' },
    common: {
      loading: 'Загрузка...', error: 'Ошибка', retry: 'Повторить', currency: 'сум',
      close: 'Закрыть', back: 'Назад', next: 'Далее', prev: 'Назад', save: 'Сохранить',
      cancel: 'Отмена', delete: 'Удалить', edit: 'Редактировать', confirm: 'Подтвердить',
      search: 'Поиск', noResults: 'Ничего не найдено', loadMore: 'Показать ещё',
    },
  },
  uz: {
    nav: {
      women: 'Ayollar', new: 'Yangiliklar', sale: 'Chegirmalar', catalog: 'Katalog',
      about: 'Biz haqimizda', stores: 'Do\'konlar', search: 'Qidirish', wishlist: 'Sevimlilar',
      cart: 'Savat', account: 'Kabinet', login: 'Kirish', logout: 'Chiqish',
    },
    categories: {
      dresses: 'Ko\'ylaklar', jackets: 'Jaketlar', jeans: 'Jinsilar', shoes: 'Poyabzallar',
      bags: 'Sumkalar', accessories: 'Aksessuarlar', tops: 'Toplar', skirts: 'Yubkalar', coats: 'Palto',
    },
    product: {
      addToCart: 'Savatga', addToWishlist: 'Sevimlilarga', size: 'O\'lcham', color: 'Rang',
      inStock: 'Mavjud', outOfStock: 'Mavjud emas', new: 'Yangi', sale: 'Chegirma',
      trending: 'Trend', similarProducts: 'O\'xshash mahsulotlar', alsoBought: 'Bunga qo\'shib olishadi', description: 'Tavsif',
      composition: 'Tarkib', care: 'Parvarish',
      reviews: 'Xaridorlar sharhlari', reviewsWord: 'sharh', noReviews: 'Hozircha sharhlar yo\'q',
      writeReview: 'Sharh yozish', yourRating: 'Bahoyingiz', yourName: 'Ismingiz',
      yourReview: 'Sharhingiz', submitReview: 'Sharhni yuborish',
      reviewSubmitted: 'Rahmat! Sharhingiz yuborildi va tekshiruvdan so\'ng chop etiladi.',
    },
    cart: {
      title: 'Savat', empty: 'Savat bo\'sh', subtotal: 'Jami', checkout: 'Buyurtma berish',
      remove: 'O\'chirish', qty: 'Miqdor',
      delivery_notice: 'Buyurtma tasdiqlanganidan so\'ng menejerimiz yetkazib berish usulini aniqlashtirish uchun siz bilan bog\'lanadi.',
      reserve_notice: 'Mahsulotlar faqat to\'lovdan so\'ng bron qilinadi.',
    },
    checkout: {
      title: 'Buyurtma rasmiylashtirish', name: 'Ism va familiya', email: 'Elektron pochta',
      phone: 'Telefon', comment: 'Izoh', submit: 'Buyurtmani tasdiqlash',
      couponCode: 'Kupon kodi', couponPlaceholder: 'Kodni kiriting', couponApply: 'Qo\'llash',
      couponRemove: 'O\'chirish', discount: 'Chegirma', total: 'To\'lov summasi',
      deliveryAddressTitle: 'Yetkazib berish manzili', deliveryCity: 'Shahar', deliveryStreet: 'Ko\'cha',
      deliveryBuilding: 'Uy', deliveryApartment: 'Xonadon / ofis (ixtiyoriy)',
      deliveryLandmark: 'Mo\'ljal (ixtiyoriy)', deliveryLandmarkPlaceholder: 'Masalan: bozor yaqinida, ko\'k darvoza',
    },
    filters: {
      title: 'Filtrlar', clear: 'Tozalash', apply: 'Qo\'llash', sort: 'Saralash',
      newest: 'Yangilar', priceAsc: 'Narx: arzon', priceDesc: 'Narx: qimmat',
      popular: 'Mashhur', price: 'Narx', priceFrom: 'Dan', priceTo: 'Gacha', brand: 'Brend', size: 'O\'lcham',
      color: 'Rang', season: 'Fasl', inStock: 'Mavjud',
    },
    seasons: {
      all: 'Barcha fasllar', spring: 'Bahor', summer: 'Yoz', autumn: 'Kuz', winter: 'Qish',
    },
    home: {
      heroTitle: 'Farg\'onada tug\'ilgan moda',
      heroImageAlt: 'Made in Moda — Farg\'ona ayollar kiyimi',
      newArrivals: 'Yangi kelganlar', discounts: 'Chegirmalar', trending: 'Trendlar',
      categories: 'Kategoriyalar', ourStores: 'Bizning do\'konlar', latestNews: 'Yangiliklar', viewAll: 'Hammasini ko\'rish',
      newSub: 'Endigina kelgan', discountsSub: 'Maxsus narxlar', discountsUpTo: '{n}% gacha chegirma',
      moreTitle: 'Do\'konda yana', moreSub: 'Katalogdagi boshqa mahsulotlar',
      seasonal: {
        winter: { title: 'Qishki tanlov', sub: 'Issiq va zamonaviy' },
        spring: { title: 'Bahorgi tanlov', sub: 'Yengil liboslar vaqti' },
        summer: { title: 'Yozgi tanlov', sub: 'Issiq kunlar uchun' },
        autumn: { title: 'Kuzgi tanlov', sub: 'Shinam fasl' },
      },
    },
    stores: {
      store1Name: 'TsUM do\'koni', store1Addr: 'Farg\'ona sh., Mustaqillik ko\'chasi 13, Eski TsUM, 2-qavat, 20-do\'kon',
      store2Name: 'T.Center do\'koni', store2Addr: 'Farg\'ona sh., «T.Center» savdo markazi, 1-qavat',
      hours: 'Du–Ya: 10:00 – 20:00', openNow: 'Ochiq', directions: 'Yo\'nalish',
    },
    track: {
      title: 'Buyurtmani kuzatish',
      subtitle: "Buyurtma raqami va telefon raqamini — rasmiylashtirishda ko'rsatgandek — kiriting.",
      orderNumber: 'Buyurtma raqami', orderNumberPlaceholder: 'Masalan, #1042',
      phone: 'Telefon', phonePlaceholder: 'Buyurtma berishda ko\'rsatilgandek',
      submit: 'Buyurtmani topish', searching: 'Qidirilmoqda...',
      notFound: "Buyurtma topilmadi. Raqam va telefonni tekshiring — ular buyurtma berishda ko'rsatilganlar bilan mos bo'lishi kerak.",
      searchAnother: 'Boshqa buyurtmani topish', orderedOn: 'Rasmiylashtirilgan', items: 'Mahsulotlar',
      total: 'Jami', discount: 'Chegirma', status: 'Holati',
      statusLabels: {
        pending: 'Tasdiqlanishi kutilmoqda', confirmed: 'Tasdiqlangan', processing: 'Jarayonda',
        ready: 'Olib ketishga tayyor', delivered: 'Yetkazib berilgan', cancelled: 'Bekor qilingan',
      },
    },
    account: { orders: 'Buyurtmalarim', wishlist: 'Sevimlilar', profile: 'Profil', settings: 'Sozlamalar' },
    common: {
      loading: 'Yuklanmoqda...', error: 'Xato', retry: 'Qayta urinish', currency: 'so\'m',
      close: 'Yopish', back: 'Orqaga', next: 'Keyingi', prev: 'Oldingi', save: 'Saqlash',
      cancel: 'Bekor qilish', delete: 'O\'chirish', edit: 'Tahrirlash', confirm: 'Tasdiqlash',
      search: 'Qidirish', noResults: 'Hech narsa topilmadi', loadMore: 'Ko\'proq ko\'rsatish',
    },
  },
  en: {
    nav: {
      women: 'Women', new: 'New In', sale: 'Sale', catalog: 'Catalog',
      about: 'About', stores: 'Stores', search: 'Search', wishlist: 'Wishlist',
      cart: 'Cart', account: 'Account', login: 'Sign In', logout: 'Sign Out',
    },
    categories: {
      dresses: 'Dresses', jackets: 'Jackets', jeans: 'Jeans', shoes: 'Shoes',
      bags: 'Bags', accessories: 'Accessories', tops: 'Tops', skirts: 'Skirts', coats: 'Coats',
    },
    product: {
      addToCart: 'Add to Cart', addToWishlist: 'Add to Wishlist', size: 'Size', color: 'Color',
      inStock: 'In Stock', outOfStock: 'Out of Stock', new: 'New', sale: 'Sale',
      trending: 'Trending', similarProducts: 'Similar Products', alsoBought: 'Frequently Bought Together', description: 'Description',
      composition: 'Composition', care: 'Care',
      reviews: 'Customer Reviews', reviewsWord: 'reviews', noReviews: 'No reviews yet',
      writeReview: 'Write a Review', yourRating: 'Your Rating', yourName: 'Your Name',
      yourReview: 'Your Review', submitReview: 'Submit Review',
      reviewSubmitted: 'Thank you! Your review has been submitted and will appear after moderation.',
    },
    cart: {
      title: 'Shopping Cart', empty: 'Your cart is empty', subtotal: 'Subtotal', checkout: 'Checkout',
      remove: 'Remove', qty: 'Qty',
      delivery_notice: 'After order confirmation, our manager will contact you regarding available delivery options through third-party services.',
      reserve_notice: 'Items are reserved only after successful payment.',
    },
    checkout: {
      title: 'Checkout', name: 'Full Name', email: 'Email Address',
      phone: 'Phone Number', comment: 'Order Notes', submit: 'Confirm Order',
      couponCode: 'Coupon Code', couponPlaceholder: 'Enter code', couponApply: 'Apply',
      couponRemove: 'Remove', discount: 'Discount', total: 'Total',
      deliveryAddressTitle: 'Delivery Address', deliveryCity: 'City', deliveryStreet: 'Street',
      deliveryBuilding: 'House/Building', deliveryApartment: 'Apt. / Office (optional)',
      deliveryLandmark: 'Landmark (optional)', deliveryLandmarkPlaceholder: 'E.g. near the market, blue gate',
    },
    filters: {
      title: 'Filters', clear: 'Clear All', apply: 'Apply', sort: 'Sort By',
      newest: 'Newest', priceAsc: 'Price: Low to High', priceDesc: 'Price: High to Low',
      popular: 'Most Popular', price: 'Price', priceFrom: 'From', priceTo: 'To', brand: 'Brand', size: 'Size',
      color: 'Color', season: 'Season', inStock: 'In Stock',
    },
    seasons: {
      all: 'All Seasons', spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter',
    },
    home: {
      heroTitle: 'Fashion born in Fergana',
      heroImageAlt: 'Made in Moda — women\'s fashion from Fergana',
      newArrivals: 'New Arrivals', discounts: 'Sale', trending: 'Trending Now',
      categories: 'Categories', ourStores: 'Our Stores', latestNews: 'Latest News', viewAll: 'View All',
      newSub: 'Just in', discountsSub: 'Special prices', discountsUpTo: 'Up to {n}% off',
      moreTitle: 'More from the store', moreSub: 'The rest of the catalog',
      seasonal: {
        winter: { title: 'The winter edit', sub: 'Warm and stylish' },
        spring: { title: 'The spring edit', sub: 'Time for lighter looks' },
        summer: { title: 'The summer edit', sub: 'For hot days' },
        autumn: { title: 'The autumn edit', sub: 'Cosy season' },
      },
    },
    stores: {
      store1Name: 'TsUM Store', store1Addr: 'Fergana, Mustaqillik St. 13, Old TsUM, 2nd floor, shop 20',
      store2Name: 'T.Center Store', store2Addr: 'Fergana, T.Center Mall, 1st floor',
      hours: 'Mon–Sun: 10:00 AM – 8:00 PM', openNow: 'Open Now', directions: 'Get Directions',
    },
    track: {
      title: 'Track Your Order',
      subtitle: 'Enter your order number and phone number — exactly as you did at checkout.',
      orderNumber: 'Order Number', orderNumberPlaceholder: 'e.g. #1042',
      phone: 'Phone', phonePlaceholder: 'Same as at checkout',
      submit: 'Track Order', searching: 'Searching...',
      notFound: "Order not found. Double-check the order number and phone — they must match exactly what you entered at checkout.",
      searchAnother: 'Track another order', orderedOn: 'Placed on', items: 'Items',
      total: 'Total', discount: 'Discount', status: 'Status',
      statusLabels: {
        pending: 'Awaiting confirmation', confirmed: 'Confirmed', processing: 'Processing',
        ready: 'Ready for pickup', delivered: 'Delivered', cancelled: 'Cancelled',
      },
    },
    account: { orders: 'My Orders', wishlist: 'Wishlist', profile: 'Profile', settings: 'Settings' },
    common: {
      loading: 'Loading...', error: 'Error', retry: 'Retry', currency: 'UZS',
      close: 'Close', back: 'Back', next: 'Next', prev: 'Prev', save: 'Save',
      cancel: 'Cancel', delete: 'Delete', edit: 'Edit', confirm: 'Confirm',
      search: 'Search', noResults: 'No results found', loadMore: 'Load More',
    },
  },
} as const

export type TranslationKey = keyof typeof translations['ru']

export function useT(locale: Locale) {
  return translations[locale] ?? translations['ru']
}

export function getI18n(obj: { ru: string; uz: string; en: string }, locale: Locale): string {
  return obj[locale] || obj['ru'] || ''
}

/**
 * 05.11.2026: `new Intl.NumberFormat(...)` — одна из самых дорогих операций браузера (разбор данных локали).
 * Раньше форматтер создавался заново на КАЖДЫЙ вызов `formatPrice`, а на главной цены выводятся десятки раз:
 * в профиле загрузки на телефоне (процессор ×4) это было ≈540 мс — самый тяжёлый одиночный кусок нашего кода.
 * Теперь форматтер создаётся один раз при первом вызове. Результат строки тот же (разделитель тысяч — как был).
 */
let priceFormatter: Intl.NumberFormat | null = null

export function formatPrice(amount: number, locale: Locale): string {
  const currency = translations[locale].common.currency
  priceFormatter ??= new Intl.NumberFormat('ru-RU')
  return `${priceFormatter.format(amount)} ${currency}`
}
