import type { Product, Category, Employee, Store, Holiday } from '@/core/domain'
import { nowIso } from './localStorageClient'

const now = nowIso()

// Те же 9 праздников, что засеяны backend-миграцией eeee5a1f2c9b — чтобы
// демо-режим (local) показывал ту же картину, что и реальный backend.
export const SEED_HOLIDAYS: Holiday[] = [
  { id: 'holiday-new-year', key: 'new_year', name: 'Новый год', startMonth: 12, startDay: 31, endMonth: 1, endDay: 1, isActive: true, musicUrl: null, createdAt: now, updatedAt: now },
  { id: 'holiday-womens-day', key: 'womens_day', name: 'День женщин', startMonth: 3, startDay: 8, endMonth: 3, endDay: 8, isActive: true, musicUrl: null, createdAt: now, updatedAt: now },
  { id: 'holiday-navruz', key: 'navruz', name: 'Навруз', startMonth: 3, startDay: 21, endMonth: 3, endDay: 21, isActive: true, musicUrl: null, createdAt: now, updatedAt: now },
  { id: 'holiday-memorial-day', key: 'memorial_day', name: 'День Памяти и Почестей', startMonth: 5, startDay: 9, endMonth: 5, endDay: 9, isActive: true, musicUrl: null, createdAt: now, updatedAt: now },
  { id: 'holiday-roza-hayit', key: 'roza_hayit', name: 'Ро\u02bbза хайит (Ийд аль-Фитр)', startMonth: 3, startDay: 20, endMonth: 3, endDay: 20, isActive: true, musicUrl: null, createdAt: now, updatedAt: now },
  { id: 'holiday-qurbon-hayit', key: 'qurbon_hayit', name: 'Курбан хайит (Ийд аль-Адха)', startMonth: 5, startDay: 27, endMonth: 5, endDay: 27, isActive: true, musicUrl: null, createdAt: now, updatedAt: now },
  { id: 'holiday-independence-day', key: 'independence_day', name: 'День Независимости', startMonth: 9, startDay: 1, endMonth: 9, endDay: 1, isActive: true, musicUrl: null, createdAt: now, updatedAt: now },
  { id: 'holiday-teachers-day', key: 'teachers_day', name: 'День учителя и наставника', startMonth: 10, startDay: 1, endMonth: 10, endDay: 1, isActive: true, musicUrl: null, createdAt: now, updatedAt: now },
  { id: 'holiday-constitution-day', key: 'constitution_day', name: 'День Конституции', startMonth: 12, startDay: 8, endMonth: 12, endDay: 8, isActive: true, musicUrl: null, createdAt: now, updatedAt: now },
]

export const SEED_STORES: Store[] = [
  {
    id: 'store-1',
    lat: 40.3868, lng: 71.7840,
    phone: '+998 91 681 55 50',
    contactPerson: 'Нишонов Отабек',
    isActive: true,
    translations: [
      { locale: 'ru', fields: { name: 'Магазин ЦУМ', address: 'ул. Мустакиллик 13, Старый ЦУМ, 2 этаж, магазин 20', city: 'г. Фергана', hours: 'Пн–Вс: 10:00 – 20:00' } },
      { locale: 'uz', fields: { name: 'TsUM do\'koni', address: 'Mustaqillik ko\'chasi 13, Eski TsUM, 2-qavat, 20-do\'kon', city: 'Farg\'ona sh.', hours: 'Du–Ya: 10:00 – 20:00' } },
      { locale: 'en', fields: { name: 'TsUM Store', address: 'Mustaqillik St. 13, Old TsUM, 2nd floor, shop 20', city: 'Fergana', hours: 'Mon–Sun: 10:00 AM – 8:00 PM' } },
    ],
    createdAt: now, updatedAt: now,
  },
  {
    id: 'store-2',
    lat: 40.3820, lng: 71.7783,
    phone: '+998 91 671 55 50',
    contactPerson: 'Нишонова Хилолахон',
    isActive: true,
    translations: [
      { locale: 'ru', fields: { name: 'Магазин Т.Центр', address: 'ТЦ «Т.Центр», 1 этаж', city: 'г. Фергана', hours: 'Пн–Вс: 10:00 – 20:00' } },
      { locale: 'uz', fields: { name: 'T.Center do\'koni', address: '«T.Center» savdo markazi, 1-qavat', city: 'Farg\'ona sh.', hours: 'Du–Ya: 10:00 – 20:00' } },
      { locale: 'en', fields: { name: 'T.Center Store', address: 'T.Center Mall, 1st floor', city: 'Fergana', hours: 'Mon–Sun: 10:00 AM – 8:00 PM' } },
    ],
    createdAt: now, updatedAt: now,
  },
]

export const SEED_CATEGORIES: Category[] = [
  { id:'cat-1', slug:'dresses', parentId:null, emoji:'👗', colorFrom:'#3D1F30', colorTo:'#9E4F70', order:1,
    translations:[
      { locale:'ru', fields:{ name:'Платья' } },
      { locale:'uz', fields:{ name:'Ko\'ylaklar' } },
      { locale:'en', fields:{ name:'Dresses' } },
    ],
    seo:[{ locale:'ru', fields:{ metaTitle:'Платья — Made in Moda', metaDescription:'Женские платья в Фергане' } }],
    createdAt: now, updatedAt: now },
  { id:'cat-2', slug:'jackets', parentId:null, emoji:'🧥', colorFrom:'#1F2D3D', colorTo:'#4F7E9E', order:2,
    translations:[
      { locale:'ru', fields:{ name:'Жакеты' } },
      { locale:'uz', fields:{ name:'Jaketlar' } },
      { locale:'en', fields:{ name:'Jackets' } },
    ],
    seo:[{ locale:'ru', fields:{ metaTitle:'Жакеты — Made in Moda', metaDescription:'Женские жакеты в Фергане' } }],
    createdAt: now, updatedAt: now },
  { id:'cat-3', slug:'jeans', parentId:null, emoji:'👖', colorFrom:'#1F3530', colorTo:'#3F8F78', order:3,
    translations:[
      { locale:'ru', fields:{ name:'Джинсы' } },
      { locale:'uz', fields:{ name:'Jinsilar' } },
      { locale:'en', fields:{ name:'Jeans' } },
    ],
    seo:[{ locale:'ru', fields:{ metaTitle:'Джинсы — Made in Moda', metaDescription:'Женские джинсы в Фергане' } }],
    createdAt: now, updatedAt: now },
  { id:'cat-4', slug:'shoes', parentId:null, emoji:'👠', colorFrom:'#3D2510', colorTo:'#C97B3D', order:4,
    translations:[
      { locale:'ru', fields:{ name:'Обувь' } },
      { locale:'uz', fields:{ name:'Poyabzallar' } },
      { locale:'en', fields:{ name:'Shoes' } },
    ],
    seo:[{ locale:'ru', fields:{ metaTitle:'Обувь — Made in Moda', metaDescription:'Женская обувь в Фергане' } }],
    createdAt: now, updatedAt: now },
  { id:'cat-5', slug:'bags', parentId:null, emoji:'👜', colorFrom:'#2A1F3D', colorTo:'#7A5FB8', order:5,
    translations:[
      { locale:'ru', fields:{ name:'Сумки' } },
      { locale:'uz', fields:{ name:'Sumkalar' } },
      { locale:'en', fields:{ name:'Bags' } },
    ],
    seo:[{ locale:'ru', fields:{ metaTitle:'Сумки — Made in Moda', metaDescription:'Женские сумки в Фергане' } }],
    createdAt: now, updatedAt: now },
  { id:'cat-6', slug:'accessories', parentId:null, emoji:'💍', colorFrom:'#3D1F2A', colorTo:'#B8597D', order:6,
    translations:[
      { locale:'ru', fields:{ name:'Аксессуары' } },
      { locale:'uz', fields:{ name:'Aksessuarlar' } },
      { locale:'en', fields:{ name:'Accessories' } },
    ],
    seo:[{ locale:'ru', fields:{ metaTitle:'Аксессуары — Made in Moda', metaDescription:'Аксессуары в Фергане' } }],
    createdAt: now, updatedAt: now },
]

function makeVariants(productId: string, basePrice: number, compareAt?: number): Product['variants'] {
  const sizes = ['S', 'M', 'L']
  const colors = [{ name: 'Чёрный', hex: '#1A1A1A' }, { name: 'Бежевый', hex: '#D4B896' }]
  const variants: Product['variants'] = []
  let i = 0
  for (const color of colors) {
    for (const size of sizes) {
      i++
      const stock = [0, 3, 5, 8][i % 4]
      variants.push({
        id: `${productId}-v${i}`,
        productId,
        size,
        colorName: color.name,
        colorHex: color.hex,
        sku: `${productId.toUpperCase()}-${size}-${color.name.slice(0, 2).toUpperCase()}`,
        price: basePrice,
        compareAtPrice: compareAt,
        stock,
        availability: stock === 0 ? 'out_of_stock' : stock <= 3 ? 'low_stock' : 'in_stock',
        images: [],
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
    }
  }
  return variants
}

function makeProduct(
  id: string, slug: string, nameRu: string, brand: string, price: number,
  compareAt: number | undefined, categoryId: string, isNew: boolean, isTrending: boolean, isFeatured: boolean,
): Product {
  return {
    id, slug, categoryId, brand, basePrice: price, status: 'active',
    isNew, isTrending, isFeatured, season: 'all',
    translations: [
      { locale: 'ru', fields: { name: nameRu, description: 'Стильная и элегантная модель из высококачественных материалов.', composition: '', careInstructions: '' } },
      { locale: 'uz', fields: { name: nameRu, description: 'Yuqori sifatli materiallardan tayyorlangan zamonaviy model.', composition: '', careInstructions: '' } },
      { locale: 'en', fields: { name: nameRu, description: 'A stylish and elegant model crafted from high-quality materials.', composition: '', careInstructions: '' } },
    ],
    seo: [
      { locale: 'ru', fields: { metaTitle: `${nameRu} — Made in Moda`, metaDescription: `Купить ${nameRu} от ${brand} в Фергане` } },
    ],
    // 10.10.2026: раньше здесь были 2 захардкоженных ссылки на Unsplash,
    // ОБЩИЕ для всех товаров локального demo-режима (NEXT_PUBLIC_REPO_MODE=
    // local). Та же болезнь, что уже чинили в HeroSection 23.09.2026 (см.
    // CLAUDE.md, хронология) — внешний хотлинк недоступен на сети
    // владельца, next/image не может его получить. Для HeroSection тогда
    // просто убрали фото, но здесь оно для КАЖДОГО товара на сайте — не
    // уберёшь, карточка без фото выглядит сломанной. Хуже того: воспроизвёл
    // вживую (headless-браузер) — недоступный хост в данном случае не
    // "тихо не грузится", а СИНИХРОННО роняет весь рендер страницы товара
    // (см. новый `ImageErrorBoundary` в components/ui/SafeImage.tsx) —
    // то есть это была вероятная причина жалобы "страница товара падает".
    // Backend-сид (`seed_data.py`, `demo_image_urls()`) уже решал эту же
    // задачу иначе — собственные локальные JPG в `frontend/public/
    // demo-products/{slug}-1.jpg`/`-2.jpg`, раздаются самим Next.js,
    // никакого внешнего хоста. Теперь локальный demo-режим использует ТЕ ЖЕ
    // файлы и то же соглашение об именах — оба demo-источника (backend-сид
    // и localStorage-режим) показывают одинаковые фото и одинаково не
    // зависят от внешней сети.
    images: [
      { id: `${id}-img1`, productId: id, variantId: null, url: `/demo-products/${slug}-1.jpg`, altTranslations: [{ locale: 'ru' as const, fields: { alt: nameRu } }], order: 1, isPrimary: true, createdAt: now, updatedAt: now },
      { id: `${id}-img2`, productId: id, variantId: null, url: `/demo-products/${slug}-2.jpg`, altTranslations: [{ locale: 'ru' as const, fields: { alt: nameRu } }], order: 2, isPrimary: false, createdAt: now, updatedAt: now },
    ],
    variants: makeVariants(id, price, compareAt),
    tags: [brand.toLowerCase()],
    createdAt: now,
    updatedAt: now,
  }
}

export const SEED_PRODUCTS: Product[] = [
  makeProduct('p1', 'pinko-dress-floral', 'Платье PINKO Floral', 'PINKO', 890000, undefined, 'cat-1', true, false, true),
  makeProduct('p2', 'lv-jacket-premium', 'Жакет L&V Premium', 'L&V', 1450000, undefined, 'cat-2', true, false, true),
  makeProduct('p3', 'turkey-bag-craft', 'Сумка Turkey Craft', 'TURKEY', 680000, undefined, 'cat-5', false, true, false),
  makeProduct('p4', 'slim-jeans-2025', 'Джинсы Slim Fit 2025', 'PREMIUM', 520000, undefined, 'cat-3', true, false, false),
  makeProduct('p5', 'summer-dress-light', 'Сарафан летний лёгкий', 'COLLECTION', 420000, 700000, 'cat-1', false, false, false),
  makeProduct('p6', 'elegant-heels', 'Босоножки элегантные', 'SHOES', 350000, 500000, 'cat-4', false, false, false),
  makeProduct('p7', 'jewelry-set-gold', 'Набор украшений золото', 'ACCESSORIES', 180000, 360000, 'cat-6', false, false, false),
  makeProduct('p8', 'chiffon-blouse', 'Блузка шифоновая', 'TREND', 290000, 390000, 'cat-1', false, false, false),
  makeProduct('p9', 'mango-midi-dress', 'Платье миди Mango', 'MANGO', 1100000, undefined, 'cat-1', true, true, true),
  makeProduct('p10', 'zara-trench', 'Пальто-тренч', 'ZARA', 1800000, undefined, 'cat-2', true, false, true),
]

export const SEED_EMPLOYEES: Employee[] = [
  {
    id: 'e2', fullName: 'Дилноза Каримова', login: 'dilnoza.admin', role: 'administrator',
    storeId: 'store-1', phone: '+998 91 234 56 78', isActive: true,
    permissions: ['products.view','products.manage','categories.manage','orders.view','orders.manage','sales.record','employees.view','news.manage','analytics.view'],
    lastLoginAt: '2025-06-19T17:40:00Z', createdAt: '2024-02-01T09:00:00Z', updatedAt: now,
  },
  {
    id: 'e3', fullName: 'Шахзода Рахимова', login: 'shahzoda.m1', role: 'manager',
    storeId: 'store-1', phone: '+998 90 111 22 33', isActive: true,
    permissions: ['products.view','products.manage','orders.view','sales.record','analytics.view'],
    lastLoginAt: '2025-06-20T07:55:00Z', createdAt: '2024-03-10T09:00:00Z', updatedAt: now,
  },
  {
    id: 'e4', fullName: 'Озода Турсунова', login: 'ozoda.seller1', role: 'seller',
    storeId: 'store-1', phone: '+998 93 445 56 67', isActive: true,
    permissions: ['products.view','sales.record'],
    lastLoginAt: '2025-06-20T09:02:00Z', createdAt: '2024-04-05T09:00:00Z', updatedAt: now,
  },
  {
    id: 'e5', fullName: 'Малика Эргашева', login: 'malika.seller2', role: 'seller',
    storeId: 'store-2', phone: '+998 94 778 89 90', isActive: true,
    permissions: ['products.view','sales.record'],
    lastLoginAt: '2025-06-18T19:30:00Z', createdAt: '2024-05-20T09:00:00Z', updatedAt: now,
  },
  {
    id: 'e6', fullName: 'Нодира Абдуллаева', login: 'nodira.seller3', role: 'seller',
    storeId: 'store-2', phone: '+998 97 112 23 34', isActive: false,
    permissions: ['products.view','sales.record'],
    lastLoginAt: '2025-05-02T12:00:00Z', createdAt: '2024-06-12T09:00:00Z', updatedAt: now,
  },
]

/** Пароли сотрудников храним отдельно от Employee — см. комментарий в IEmployeeRepository. */
export const SEED_EMPLOYEE_PASSWORDS: Record<string, string> = {
  e2: 'admin123', e3: 'manager123', e4: 'seller123', e5: 'seller123', e6: 'seller123',
}
