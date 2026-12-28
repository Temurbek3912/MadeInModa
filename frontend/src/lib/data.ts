/**
 * Этот файл когда-то содержал мок-данные товаров, категорий и магазинов —
 * все они теперь живут в core/repositories/local/storage/seedData.ts
 * и доступны через core/services (ProductService, CategoryService, StoreService).
 *
 * Здесь остаётся только то, что пока не вошло в основную архитектуру:
 * - BRANDS: справочный список для фильтра по бренду в каталоге
 * - NEWS: новостные посты на главной странице (отдельная фича, не часть
 *   доменной модели заказов/товаров/сотрудников)
 */

export const BRANDS = ['PINKO', 'L&V', 'TURKEY', 'ZARA', 'MANGO', 'RESERVED', 'MASSIMO DUTTI', 'BERSHKA', 'STRADIVARIUS', 'H&M']

interface NewsI18nText {
  ru: string
  uz: string
  en: string
}

export interface NewsPost {
  id: string
  slug: string
  title: NewsI18nText
  excerpt: NewsI18nText
  body: NewsI18nText
  image_url: string
  is_published: boolean
  published_at: string
  author_id: string
}

export const NEWS: NewsPost[] = [
  {
    id: 'n1', slug: 'summer-collection-2025',
    title:   { ru:'Летняя коллекция 2025: яркость и свобода', uz:'Yozgi kolleksiya 2025', en:'Summer Collection 2025' },
    excerpt: { ru:'Открываем сезон лёгкости и цвета.', uz:'Rang va yengillik faslini ochamiz.', en:'Opening the season of lightness and color.' },
    body:    { ru:'Подробнее о коллекции...', uz:'Kolleksiya haqida batafsil...', en:'More about the collection...' },
    image_url: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&q=80',
    is_published: true, published_at: '2025-06-02T10:00:00Z', author_id: 'admin',
  },
  {
    id: 'n2', slug: 'grand-sale-season',
    title:   { ru:'Грандиозная распродажа: до 50% на весь сезон', uz:'Katta sotuv: butun mavsumga 50% gacha', en:'Grand Sale: Up to 50% Off' },
    excerpt: { ru:'Не пропустите лучшие скидки сезона.', uz:'Mavsum chegirmalarini o\'tkazib yubormang.', en:'Don\'t miss the best deals of the season.' },
    body:    { ru:'Подробности акции...', uz:'Aksiya tafsilotlari...', en:'Sale details...' },
    image_url: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=800&q=80',
    is_published: true, published_at: '2025-05-28T10:00:00Z', author_id: 'admin',
  },
  {
    id: 'n3', slug: 'new-brands-turkey',
    title:   { ru:'Новые бренды из Турции уже в магазине', uz:'Turkiyadan yangi brendlar do\'konda', en:'New Turkish Brands Have Arrived' },
    excerpt: { ru:'Расширяем ассортимент лучшими брендами.', uz:'Eng yaxshi brendlar bilan assortimentni kengaytiramiz.', en:'Expanding our range with the best brands.' },
    body:    { ru:'Подробнее о брендах...', uz:'Brendlar haqida batafsil...', en:'More about brands...' },
    image_url: 'https://images.unsplash.com/photo-1558171813-2b4b9c6e6e9f?w=800&q=80',
    is_published: true, published_at: '2025-05-20T10:00:00Z', author_id: 'admin',
  },
]
