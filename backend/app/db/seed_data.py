"""
Чистые данные demo-каталога — без единого импорта из app.core/app.db.base.

Зачем отдельный файл: этот список нужен ДВУМ независимым потребителям —
`app/db/seed.py` (создаёт товары в БД) и `backend/scripts/generate_demo_images.py`
(рисует для них локальные placeholder-фото в frontend/public/demo-products/).
Раньше список товаров жил только в seed.py, а генератор картинок либо
дублировал бы его (риск разъехаться), либо пришлось бы импортировать
seed.py целиком — а это тянет за собой app.core.config.settings (требует
настроенных env-переменных БД/JWT) и app.db.base (создаёт async engine)
только ради тюплов с названиями товаров. Этот модуль — чистые данные,
только stdlib, безопасно импортировать откуда угодно.
"""

from __future__ import annotations

# (slug, emoji, color_from, color_to, order, name_ru, name_uz, name_en)
DEMO_CATEGORIES: list[tuple[str, str, str, str, int, str, str, str]] = [
    ("dresses", "👗", "#3D1F30", "#9E4F70", 1, "Платья", "Ko'ylaklar", "Dresses"),
    ("jackets", "🧥", "#1F2D3D", "#4F7E9E", 2, "Жакеты", "Jaketlar", "Jackets"),
    ("jeans", "👖", "#1F3530", "#3F8F78", 3, "Джинсы", "Jinsilar", "Jeans"),
    ("shoes", "👠", "#3D2510", "#C97B3D", 4, "Обувь", "Poyabzallar", "Shoes"),
    ("bags", "👜", "#2A1F3D", "#7A5FB8", 5, "Сумки", "Sumkalar", "Bags"),
    ("accessories", "💍", "#3D1F2A", "#B8597D", 6, "Аксессуары", "Aksessuarlar", "Accessories"),
]

# (slug, name_ru, brand, price, compare_at, category_slug, is_new, is_trending, is_featured)
#
# 2026-08-28: было 10 товаров на 6 категорий (некоторые категории вообще
# без единого товара) — владелец не мог протестировать поиск/фильтры/
# сортировку. Расширено до 41 товара, минимум 6 на категорию, с разбросом
# цен, скидок (compare_at) и флагов new/trending/featured — достаточно,
# чтобы осмысленно проверить все фильтры каталога.
DEMO_PRODUCTS: list[tuple[str, str, str, int, int | None, str, bool, bool, bool]] = [
    # --- Платья (8) ---
    (
        "pinko-dress-floral",
        "Платье PINKO Floral",
        "PINKO",
        890000,
        None,
        "dresses",
        True,
        False,
        True,
    ),
    (
        "summer-dress-light",
        "Сарафан летний лёгкий",
        "COLLECTION",
        420000,
        700000,
        "dresses",
        False,
        False,
        False,
    ),
    ("mango-midi-dress", "Платье миди Mango", "MANGO", 1100000, None, "dresses", True, True, True),
    ("chiffon-blouse", "Блузка шифоновая", "TREND", 290000, 390000, "dresses", False, False, False),
    (
        "silk-dress-emerald",
        "Платье шёлковое изумрудное",
        "SILK LINE",
        950000,
        None,
        "dresses",
        False,
        True,
        False,
    ),
    (
        "knit-dress-terracotta",
        "Платье вязаное терракотовое",
        "COLLECTION",
        380000,
        480000,
        "dresses",
        False,
        False,
        False,
    ),
    (
        "evening-dress-black",
        "Вечернее платье чёрное",
        "PINKO",
        1650000,
        None,
        "dresses",
        False,
        False,
        True,
    ),
    (
        "cotton-sundress-blue",
        "Сарафан хлопковый синий",
        "MANGO",
        310000,
        None,
        "dresses",
        True,
        False,
        False,
    ),
    # --- Жакеты (7) ---
    ("lv-jacket-premium", "Жакет L&V Premium", "L&V", 1450000, None, "jackets", True, False, True),
    ("zara-trench", "Пальто-тренч", "ZARA", 1800000, None, "jackets", True, False, True),
    (
        "denim-jacket-light",
        "Джинсовая куртка",
        "PREMIUM",
        650000,
        820000,
        "jackets",
        False,
        True,
        False,
    ),
    (
        "wool-coat-camel",
        "Пальто шерстяное кэмел",
        "L&V",
        2100000,
        None,
        "jackets",
        False,
        False,
        True,
    ),
    (
        "leather-jacket-black",
        "Косуха кожаная чёрная",
        "TREND",
        1350000,
        1600000,
        "jackets",
        False,
        True,
        False,
    ),
    (
        "puffer-jacket-winter",
        "Пуховик зимний",
        "COLLECTION",
        980000,
        None,
        "jackets",
        True,
        False,
        False,
    ),
    (
        "blazer-classic-beige",
        "Блейзер классический бежевый",
        "MANGO",
        720000,
        None,
        "jackets",
        False,
        False,
        False,
    ),
    # --- Джинсы (6) ---
    (
        "slim-jeans-2025",
        "Джинсы Slim Fit 2025",
        "PREMIUM",
        520000,
        None,
        "jeans",
        True,
        False,
        False,
    ),
    (
        "mom-jeans-blue",
        "Джинсы Mom Fit голубые",
        "ZARA",
        470000,
        590000,
        "jeans",
        False,
        True,
        False,
    ),
    (
        "skinny-jeans-black",
        "Джинсы Skinny чёрные",
        "TREND",
        490000,
        None,
        "jeans",
        False,
        False,
        False,
    ),
    ("wide-leg-jeans", "Джинсы палаццо", "MANGO", 540000, None, "jeans", True, False, False),
    (
        "high-waist-jeans-white",
        "Джинсы белые высокая посадка",
        "COLLECTION",
        460000,
        550000,
        "jeans",
        False,
        False,
        False,
    ),
    (
        "cargo-jeans-khaki",
        "Джинсы карго хаки",
        "PREMIUM",
        510000,
        None,
        "jeans",
        False,
        True,
        False,
    ),
    # --- Обувь (7) ---
    (
        "elegant-heels",
        "Босоножки элегантные",
        "SHOES",
        350000,
        500000,
        "shoes",
        False,
        False,
        False,
    ),
    ("sneakers-white", "Кроссовки белые кожаные", "TREND", 620000, None, "shoes", True, True, True),
    ("ankle-boots-black", "Ботильоны чёрные", "SHOES", 480000, None, "shoes", False, False, False),
    ("ballet-flats-nude", "Балетки нюдовые", "MANGO", 290000, 360000, "shoes", False, False, False),
    ("loafers-brown", "Лоферы коричневые", "PREMIUM", 410000, None, "shoes", False, False, False),
    (
        "knee-boots-suede",
        "Сапоги замшевые",
        "COLLECTION",
        890000,
        1100000,
        "shoes",
        True,
        False,
        True,
    ),
    (
        "platform-sandals",
        "Босоножки на платформе",
        "SHOES",
        380000,
        None,
        "shoes",
        False,
        True,
        False,
    ),
    # --- Сумки (6) ---
    ("turkey-bag-craft", "Сумка Turkey Craft", "TURKEY", 680000, None, "bags", False, True, False),
    (
        "shoulder-bag-quilted",
        "Сумка стёганая на плечо",
        "PINKO",
        950000,
        None,
        "bags",
        True,
        False,
        True,
    ),
    (
        "tote-bag-canvas",
        "Сумка-тоут парусиновая",
        "COLLECTION",
        320000,
        400000,
        "bags",
        False,
        False,
        False,
    ),
    (
        "crossbody-bag-mini",
        "Сумка кросс-боди мини",
        "TREND",
        410000,
        None,
        "bags",
        True,
        False,
        False,
    ),
    (
        "clutch-evening-gold",
        "Клатч вечерний золотой",
        "ACCESSORIES",
        280000,
        350000,
        "bags",
        False,
        False,
        False,
    ),
    ("backpack-leather", "Рюкзак кожаный", "L&V", 780000, None, "bags", False, True, False),
    # --- Аксессуары (7) ---
    (
        "jewelry-set-gold",
        "Набор украшений золото",
        "ACCESSORIES",
        180000,
        360000,
        "accessories",
        False,
        False,
        False,
    ),
    (
        "silk-scarf-print",
        "Платок шёлковый с принтом",
        "PINKO",
        220000,
        None,
        "accessories",
        False,
        False,
        True,
    ),
    (
        "leather-belt-black",
        "Ремень кожаный чёрный",
        "PREMIUM",
        150000,
        None,
        "accessories",
        False,
        False,
        False,
    ),
    (
        "sunglasses-cateye",
        "Очки солнцезащитные cat-eye",
        "TREND",
        260000,
        320000,
        "accessories",
        True,
        True,
        False,
    ),
    (
        "pearl-earrings",
        "Серьги жемчужные",
        "ACCESSORIES",
        195000,
        None,
        "accessories",
        False,
        False,
        False,
    ),
    (
        "statement-necklace",
        "Колье массивное",
        "MANGO",
        240000,
        300000,
        "accessories",
        False,
        False,
        False,
    ),
    (
        "hair-accessories-set",
        "Набор заколок",
        "COLLECTION",
        95000,
        None,
        "accessories",
        False,
        False,
        False,
    ),
]


def demo_image_urls(slug: str) -> list[str]:
    """
    2026-08-28: раньше ВСЕ товары получали один и тот же общий список из
    2 захардкоженных ссылок на Unsplash — 41 товар на 2 фото (жакет и
    платье показывали одинаковую картинку). Плюс хотлинк на внешний домен
    даёт "пустую рамку" при недоступности/блокировке unsplash.com на
    машине владельца (раздел 4 ТЗ).
    Теперь у каждого товара — 2 СОБСТВЕННЫХ локальных JPG, сгенерированных
    `backend/scripts/generate_demo_images.py` в frontend/public/demo-products/
    (раздаются самим Next.js как статика). Путь ОТНОСИТЕЛЬНЫЙ — next/image
    не требует настройки images.remotePatterns, и всё работает одинаково
    что в докере, что при смене домена в проде.
    """
    return [f"/demo-products/{slug}-1.jpg", f"/demo-products/{slug}-2.jpg"]
