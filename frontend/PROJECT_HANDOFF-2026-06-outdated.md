# Made in Moda — Project Handoff Document

**Дата фиксации:** июнь 2026
**Статус:** Frontend-этап завершён (URL-мультиязычность, SEO, упрощённая админка). Backend не начат.
**Назначение документа:** дать новому чату (Backend: FastAPI + PostgreSQL + JWT) полное понимание текущей архитектуры без необходимости читать весь код заново.

---

## 1. Что такое этот проект

**Made in Moda** — премиальный международный интернет-магазин женской одежды (Zara/H&M-уровень), базовый бизнес — 2 физических магазина в Фергане, Узбекистан. Цель: полноценный e-commerce с мультиязычностью (RU/UZ/EN через URL-префиксы), SEO для всех языковых версий, и предельно простой админкой для владельца и сотрудников без технического опыта.

Сейчас это **frontend-only Next.js приложение**, которое работает на `localStorage` вместо настоящего backend. Архитектура спроектирована так, чтобы подключение FastAPI не требовало переписывания компонентов — только замену слоя Repository.

---

## 2. Технологический стек (текущий, frontend)

| Слой | Технология |
|---|---|
| Framework | Next.js 14 (App Router), TypeScript strict |
| Стили | Tailwind CSS |
| Состояние (UI только) | Zustand + persist (localStorage) |
| Хранилище данных (временное) | localStorage через Repository-абстракцию |
| Шрифты | EB Garamond (заголовки) + Roboto (текст) |
| Сборка | `next build` — статическая генерация (SSG) для публичных страниц |

---

## 3. Архитектура — слоистая, готовая к backend

```
UI (components/) 
   ↓ вызывает
hooks/ (React-обёртка: loading/error/data)
   ↓ вызывает
core/services/ (бизнес-логика, валидация, агрегация)
   ↓ вызывает через DI
core/repositories/RepositoryFactory.ts (единственная точка переключения)
   ↓
core/repositories/local/*  (СЕЙЧАС: localStorage)
core/repositories/api/*    (БУДЕТ: fetch → FastAPI, заготовка есть)
```

**Ключевой принцип:** компонент никогда не знает, откуда данные. Когда backend будет готов, нужно:
1. Реализовать недостающие `Api*Repository` классы по образцу `core/repositories/api/ApiProductRepository.ts`
2. В `core/repositories/RepositoryFactory.ts` сменить `const MODE: RepositoryMode = 'local'` на `'api'`
3. **Ни один компонент, хук или сервис не изменится.**

`core/domain/`, `core/dto/`, `core/services/` не импортируют ничего из React — это чистый TypeScript, который один-к-одному ляжет в основу Pydantic-схем и бизнес-логики FastAPI.

---

## 4. Domain Models (`src/core/domain/`)

Все модели наследуют `BaseEntity { id: string, createdAt: string, updatedAt: string }` (ISO 8601 строки, `id` — `string`, готов под `cuid()`/`uuid()` в Postgres).

| Файл | Модель | Ключевые поля |
|---|---|---|
| `Product.ts` | `Product` | `slug, categoryId, brand, basePrice, status, isNew/isTrending/isFeatured, season, translations[], seo[], variants[], images[], tags[]` |
| `Product.ts` | `ProductVariant` | `productId, size, colorName, colorHex, sku, price, compareAtPrice?, stock, availability, images[], isActive` — **своя цена/остаток/SKU/фото на каждую комбинацию размер×цвет** |
| `Product.ts` | `ProductImage` | `productId, variantId: EntityId\|null, url, altTranslations[], order, isPrimary` — `variantId=null` → общее фото товара; alt-текст переводим через `Translation<T>` |
| `Category.ts` | `Category` | `slug, parentId, emoji, colorFrom/colorTo, order, translations[], seo[]` |
| `Inventory.ts` | `InventoryRecord` | `variantId, storeId, quantity, reservedQuantity` — детальный остаток по складам (сейчас не используется в UI, `ProductVariant.stock` — агрегат) |
| `Order.ts` | `Order`, `OrderItem` | `orderNumber, customerName/Phone/Email, items[], status, total, discountAmount` + `ORDER_STATUS_LABELS` |
| `Customer.ts` | `Customer` | `fullName, email, phone?, preferredLocale` — **без пароля** |
| `Employee.ts` | `Employee` | `fullName, login, role, storeId, permissions[], isActive, lastLoginAt` — **без пароля в модели** (см. раздел 9) |
| `Employee.ts` | `Role/Permission` | `RoleName = 'owner'\|'administrator'\|'manager'\|'seller'`; 11 `Permission` строк; `ROLE_DEFAULT_PERMISSIONS`, `ROLE_LABELS`, `ROLE_DESCRIPTIONS`, `ALL_PERMISSIONS` (с группировкой для UI) |
| `Review.ts` | `Review` | `productId, customerId, rating(1-5), comment, isPublished` (требует модерации) |
| `Favorite.ts` | `Favorite` | `customerId, productId, addedAt` — **join-таблица без своего `id`**, в Prisma/SQLAlchemy потребуется composite PK |
| `Discount.ts` | `Discount`, `Coupon` | `type: 'percentage'\|'fixed_amount'`, `Coupon` с `code, maxUsesTotal, maxUsesPerCustomer, usedCount` |
| `ActivityLog.ts` | `ActivityLog` | `entityType, entityId, action, field?, oldValue?, newValue?, employeeId, employeeName` — универсальный аудит-лог, retention 90 дней |
| `Store.ts` | `Store` | `lat, lng, phone, contactPerson?, translations[]` (name/address/city/hours) |
| `SalesRecord.ts` | `SalesRecord` | Офлайн-продажа в магазине (POS), списывает остаток через `adjustVariantStock` |
| `CartItem.ts` | `CartItem` | `productId, variantId, quantity, addedAt` — UI-состояние, не хранит цену (всегда живая) |

**Общие примитивы** (`shared/primitives.ts`):
- `Locale = 'ru' | 'uz' | 'en'`, `SUPPORTED_LOCALES`, `DEFAULT_LOCALE = 'ru'`
- `Translation<TFields> { locale: Locale, fields: TFields }` — единый паттерн для всего переводимого контента
- `SeoMetaFields { metaTitle, metaDescription, keywords?, canonical?, ogImage? }`, `SeoTranslation = Translation<SeoMetaFields>`
- `Money { amount: number, currency: 'UZS' }` — **определён, но НЕ используется** в моделях (везде голый `number`); это сознательный技术-долг, см. раздел 11

### Полезные доменные функции
- `resolveProductTranslation(product, locale, fallback)`, `resolveImageAlt(image, locale, fallback)` — разрешение перевода с fallback на `DEFAULT_LOCALE`
- `getTotalStock(product)`, `getAvailableSizes(product)`, `getAvailableColors(product)`, `findVariant(product, size, color)` — сетка размер×цвет
- `calculateOrderTotal(items)`, `isCouponValid(coupon, amount, now)`, `calculateDiscountAmount(type, value, base)`
- `hasPermission(employee, permission)`

---

## 5. DTO Layer (`src/core/dto/`)

DTO — то, что **реально видят компоненты**. Перевод уже разрешён на конкретный язык (плоская строка `name`, а не массив `translations[]`).

| DTO | Назначение |
|---|---|
| `ProductDTO` | Полная карточка товара (страница товара): все варианты, `availableSizes/Colors`, `minPrice`, `maxDiscountPercent` |
| `ProductSummaryDTO` | Облегчённая версия для списков/каталога: `primaryImageUrl`, `colorSwatches`, без полного описания |
| `CategoryDTO` | Плоское представление категории + `productCount` |
| `OrderDTO`, `UserDTO` | `UserDTO` — то, что видно после логина: **id, fullName, login, role, permissions, storeId, isOwner — НИКОГДА пароль/хэш** |

**Мапперы** (`dto/mappers/productMapper.ts`, `categoryMapper.ts`) — единственное место, которое знает структуру и Domain, и DTO. Когда backend начнёт отдавать JSON в другом формате, меняются только эти 2 файла.

---

## 6. Repository Layer (`src/core/repositories/`)

### Интерфейсы (`interfaces/`) — 10 контрактов
`IProductRepository`, `ICategoryRepository`, `IEmployeeRepository`, `IAuthRepository`, `IOrderRepository`, `IReviewRepository`, `IFavoriteRepository`, `ICouponRepository`, `IActivityLogRepository`, `IStoreRepository`, `ISalesRecordRepository`

Важные методы интерфейсов:
- `IProductRepository.adjustVariantStock(productId, variantId, newStock)` — **точечное** изменение остатка ОДНОГО варианта без пересборки SKU/фото остальных. Используется кнопками +1/-1/+5/-5 в админке и при записи продажи.
- `IEmployeeRepository.authenticate(login, password)` — проверка пароля происходит **внутри** репозитория; наружу выходит только `EmployeeAuthResult` без секрета.
- `IEmployeeRepository.changePassword(id, newPassword)` — отдельный метод, не через `update()`.

### Local-реализации (`local/`) — 11 классов, все на `localStorage`
Каждый репозиторий — отдельный файл `Local*Repository.ts`. Сериализация идёт через единую обёртку `local/storage/localStorageClient.ts` (`readCollection`, `writeCollection`, `generateId`, `nowIso`).

**Критично для backend-чата:** `local/storage/seedData.ts` содержит mock-данные (10 товаров, 6 категорий, 5 сотрудников, 2 магазина) — это полезный референс структуры данных для написания seed-скрипта PostgreSQL, но сам файл и весь `local/` каталог **не переносится** в backend.

### Api-заготовка (`api/`) — НЕ активна
- `httpClient.ts` — единая точка fetch-запросов, уже готова: добавляет `Authorization: Bearer <token>` из `localStorage.getItem('moda_access_token')`, обрабатывает 401, `credentials: 'include'` для cookie-сессий.
- `ApiProductRepository.ts` — единственный реализованный пример (остальные `Api*Repository` нужно дописать по аналогии при подключении backend).

### RepositoryFactory.ts — точка DI
```ts
const MODE: RepositoryMode = 'local' // ← сменить на 'api' когда backend готов
```
Содержит `getProductRepository()`, `getCategoryRepository()` и т.д. — singleton-фабрики. Сервисы вызывают только эти функции, никогда не импортируют `Local*` классы напрямую.

---

## 7. Service Layer (`src/core/services/`) — 13 сервисов

| Сервис | Ключевая логика |
|---|---|
| `ProductService` | `list`, `listFiltered` (фильтры: categorySlug/brands/sizes/colors/inStockOnly/isNew/isSale/sort), `getBySlug`, `getRelated`, `getByIds`, CRUD, `adjustVariantStock` |
| `CategoryService` | CRUD + **защита от удаления**: возвращает `{ok:false, reason}` если в категории есть товары |
| `AuthService` | `ownerLogin`, `employeeLogin` → единый `UserDTO`; `canAccess(user, permission)` |
| `EmployeeService` | CRUD, `defaultPermissionsFor(role)` |
| `OrderService` | `ORDER_STATUS_FLOW` — граф разрешённых переходов статуса (pending→confirmed→processing→ready→delivered, cancel доступен почти всегда) |
| `CartService` | **Чистые вычисления**, без персистентности — `resolve(items)` подтягивает живые `product`/`variant` по id |
| `InventoryService` | `computeAvailability(stock)` → `'in_stock'\|'low_stock'(≤3)\|'out_of_stock'(0)` |
| `DiscountService` | Валидация купона, расчёт суммы скидки |
| `ActivityLogService` | `recent(limit)` + автоочистка `purgeOlderThan(90)` при каждом обращении |
| `ReviewService`, `FavoriteService` | Отзывы с модерацией; избранное (сейчас — анонимный device-id, см. раздел 11) |
| `ImageUploadService` | **Frontend-only**: сжатие через canvas → `base64 data URL`. При backend заменяется на реальную загрузку (Cloudinary/S3), сигнатура `File → Promise<UploadedImage>` остаётся прежней |
| `StoreService` | Список магазинов с переводом |
| `SalesRecordService` | Запись офлайн-продажи + **реальное списание остатка** через `ProductService.adjustVariantStock` |

---

## 8. Hooks Layer (`src/hooks/`) — мост React ↔ Services

Общий паттерн — `useAsync(fetcher, deps)` (`hooks/shared/useAsync.ts`) даёт `{data, isLoading, error, refetch}` для всех read-хуков.

| Хук | Возвращает |
|---|---|
| `useProducts(locale, filters)`, `useProduct(slug, locale)`, `useAdminProducts()` | Товары (DTO для сайта, Domain для админки) |
| `useCreateProduct/useUpdateProduct/useDeleteProduct/useDuplicateProduct/useAdjustVariantStock` | Мутации, `{isSubmitting, error}` |
| `useCategories(locale)`, `useAdminCategories()` + CRUD-хуки | Категории |
| `useAuth()` | **Главный auth-хук.** `{user, isAuthenticated, isOwner, loginAsOwner, loginAsEmployee, logout, can}`. Сессия — `UserDTO` в Zustand+persist (`moda_session` ключ), **никогда пароль** |
| `useEmployees()` + мутации (`useChangeEmployeePassword`, `useToggleEmployeeActive`, ...) | Сотрудники |
| `useOrders()`, `useCreateOrder()`, `useUpdateOrderStatus()` | Заказы |
| `useCart()` | Zustand хранит **только** `CartItem[]` (UI-state); хук подтягивает живые `product`/`variant` через `CartService.resolve()` — корзина никогда не показывает устаревшую цену |
| `useFavorites()` | Сейчас на анонимном `device-id` (генерируется и живёт в localStorage) — готов к замене на `customer.id` после регистрации |
| `useLocale()` | **Источник истины — URL**, не Zustand! Читает `params.locale` через `useParams()` |
| `useStores`, `useActivityLog`, `useSalesRecords` | Остальные сущности |

---

## 9. Безопасность — что сделано и что НЕ сделано

**Сделано правильно (архитектурно):**
- `Employee`/`Customer` domain-модели **не содержат** поля `password`
- Пароль сотрудника хранится в **отдельном** localStorage-ключе (`employee_credentials`), полностью изолированном от объекта `Employee`, который видит весь остальной код
- `UserDTO` (то, что хранится в сессии) никогда не содержит пароль/хэш
- Проверка пароля происходит **внутри** репозитория (`authenticate()`), наружу — только результат

**НЕ сделано (намеренно отложено до backend):**
- Пароли хранятся в **открытом виде** (plaintext) — это явно помечено как временное во всех местах кодом-комментарием `TODO BACKEND`
- Владелец захардкожен в `LocalAuthRepository.ts`: `login: 'owner', password: 'moda2025owner'`
- Нет настоящего JWT — есть только заготовка чтения токена в `httpClient.ts`
- Нет CSRF/rate-limiting/RBAC на сервере — всё проверяется на клиенте (легко обойти)

### Полный список `TODO BACKEND` маркеров в коде (10 файлов)
```
src/app/[locale]/catalog/[category]/page.tsx
src/app/[locale]/product/[slug]/page.tsx
src/app/sitemap.ts
src/core/services/ImageUploadService.ts
src/core/repositories/RepositoryFactory.ts
src/core/repositories/api/httpClient.ts
src/core/repositories/interfaces/IEmployeeRepository.ts
src/core/repositories/local/LocalAuthRepository.ts
src/core/repositories/local/LocalEmployeeRepository.ts
```
Поиск `grep -rn "TODO BACKEND"` покажет точные точки замены.

### Тестовые логины (только для localStorage-демо, удалить при подключении backend)
| Логин | Пароль | Роль |
|---|---|---|
| `owner` / `moda2025owner` | — | Владелец (`/admin/owner-login`) |
| `dilnoza.admin` | `admin123` | Администратор |
| `shahzoda.m1` | `manager123` | Менеджер |
| `ozoda.seller1` | `seller123` | Продавец |

---

## 10. Мультиязычность и SEO (реализовано полностью)

### URL-структура
```
/ru, /uz, /en          — корень на каждом языке
/{locale}/catalog
/{locale}/catalog/{category}   — динамический сегмент, generateStaticParams на 6 категорий × 3 языка
/{locale}/product/{slug}       — generateStaticParams на 10 товаров × 3 языка
/{locale}/new, /sale, /stores, /about, /wishlist, /account, /checkout
/admin, /admin/login, /admin/owner-login  — ВНЕ [locale], не локализованы, всегда RU
```

### Middleware (`src/middleware.ts` — внутри `src/`, рядом с `app/`, т.к. проект использует структуру `src/app`)
Редиректит `/` → `/{locale}` на основе cookie `moda_locale` или `Accept-Language`. Не трогает `/admin`, `/_next`, `/api`, статику.

### `useLocale()` — источник истины
Locale теперь **не** в Zustand — только из URL через `useParams()`. `useUIStore` (`lib/ui-store.ts`) хранит лишь `preferredLocale` (для cookie при первом визите), `theme`, `cartOpen`, `navOpen`.

### SEO-инфраструктура
- `lib/seo/urls.ts` — `absoluteUrl(locale, path)`, `buildAlternateLanguages(path)` (hreflang с `x-default`), `toOgLocale(locale)`
- `lib/seo/jsonLd.ts` — генераторы `Organization`, `Product`, `CollectionPage` (категории), `BreadcrumbList` JSON-LD
- `app/sitemap.ts`, `app/robots.ts` — динамическая генерация, sitemap включает все товары/категории на всех языках; `/wishlist`, `/account`, `/checkout` исключены (персональные, `noindex`)
- Паттерн "server page + `*PageClient.tsx`" — везде, где нужен `generateMetadata` при клиентской интерактивности (home, product, category, catalog, new, sale, stores, about)

---

## 11. Известные технические долги (зафиксированы, не блокируют backend)

| # | Долг | Где | Критичность |
|---|---|---|---|
| 1 | `Money` определён, но не используется — везде голый `number` | Все денежные поля | Низкая (UZS без копеек, `number`↔`Int` в Postgres безопасны) |
| 2 | Мягкое удаление (`deletedAt`/`isDeleted`) отсутствует везде | Все сущности | Средняя — особенно важно для `Order`, `Employee` (финансовый/аудит trail) |
| 3 | `Favorite` без собственного `id` | `domain/Favorite.ts` | Низкая, но в Prisma/SQLAlchemy нужен явный composite PK `(customerId, productId)` |
| 4 | `ProductVariant` без `barcode`/`weight`/`dimensions` | `domain/Product.ts` | Низкая, нужно для сканера штрихкода и расчёта доставки в будущем |
| 5 | `useFavorites` на анонимном device-id, не на реальном Customer | `hooks/useFavorites.ts` | Средняя — переключить на `customer.id` после появления регистрации |
| 6 | `NEWS` (новости главной страницы) — отдельный плоский `{ru,uz,en}` формат, не через `Translation<T>` | `lib/data.ts` | Низкая, явно зафиксировано как legacy-исключение |
| 7 | `OrderItem` не имеет `createdAt`/`updatedAt` (embedded в Order) | `domain/Order.ts` | Низкая, но в Postgres `order_items` потребует дат для аудита |

---

## 12. Структура проекта (полное дерево)

```
madeinmoda/
├── src/
│   ├── middleware.ts                   ← ОБЯЗАТЕЛЬНО здесь, не в корне проекта!
│   ├── app/
│   │   ├── layout.tsx                   (root, lang динамический по params.locale)
│   │   ├── sitemap.ts, robots.ts
│   │   ├── [locale]/
│   │   │   ├── layout.tsx               (validates locale, Header/Footer/CartDrawer)
│   │   │   ├── page.tsx + HomePageClient.tsx
│   │   │   ├── about/, account/, checkout/, stores/, wishlist/   (page.tsx + *PageClient.tsx)
│   │   │   ├── catalog/page.tsx, new/page.tsx, sale/page.tsx     (все = generateMetadata + <CatalogView>)
│   │   │   ├── catalog/[category]/page.tsx + CategoryPageClient.tsx
│   │   │   └── product/[slug]/page.tsx + ProductPageClient.tsx
│   │   └── admin/
│   │       ├── page.tsx                  (защищён AdminGuard)
│   │       ├── login/page.tsx            (вход сотрудника)
│   │       └── owner-login/page.tsx      (вход владельца)
│   │
│   ├── core/                             ← ЧИСТЫЙ TypeScript, без React
│   │   ├── domain/         (15 файлов — см. раздел 4)
│   │   ├── dto/             (4 файла — см. раздел 5)
│   │   ├── repositories/
│   │   │   ├── interfaces/  (10 интерфейсов)
│   │   │   ├── local/        (11 реализаций + storage/)
│   │   │   ├── api/           (httpClient + 1 пример)
│   │   │   └── RepositoryFactory.ts
│   │   └── services/        (13 сервисов)
│   │
│   ├── hooks/               (12 файлов — см. раздел 8)
│   │
│   ├── components/
│   │   ├── layout/           Header, Footer, CartDrawer
│   │   ├── home/             HeroSection, ProductGrid, CategoriesSection, StoresSection, NewsSection, BrandsSection
│   │   ├── catalog/           CatalogView (общая логика каталога + presetFilters)
│   │   ├── ui/                 ProductCard
│   │   └── admin/             (16 файлов — см. раздел 13)
│   │
│   ├── lib/
│   │   ├── i18n.ts            (переводы интерфейса RU/UZ/EN, НЕ доменные данные)
│   │   ├── ui-store.ts         (ТОЛЬКО UI state: preferredLocale, theme, cartOpen, navOpen)
│   │   ├── data.ts              (BRANDS список + NEWS posts — legacy, вне core/)
│   │   └── seo/urls.ts, jsonLd.ts
│   │
│   └── styles/globals.css
│
├── package.json, tsconfig.json, tailwind.config.js, next.config.js, postcss.config.js
└── PROJECT_HANDOFF.md          ← этот документ
```

---

## 13. Админ-панель — текущее состояние (переработана под "просто, как ребёнку")

| Файл | Назначение | Дизайн-принцип |
|---|---|---|
| `AdminGuard.tsx` | Редирект на `/admin/login` если не авторизован | — |
| `AdminSidebar.tsx` | Плоский список разделов (не вложенные секции), крупный текст, мобильное выезжающее меню | Большие тач-таргеты |
| `AdminTopbar.tsx` | Заголовок + кнопка-гамбургер на мобильном | — |
| `DashboardView.tsx` | 3 крупные кнопки быстрых действий наверху + статистика + последние заказы | "Минимум действий" |
| `ProductsView.tsx` + `ProductTile.tsx` | **Плитки вместо таблицы.** Каждый товар — карточка с фото, статусом, и **всеми вариантами (размер×цвет) с остатками видны сразу**, без раскрытия | Главное требование пользователя |
| `StockStepper.tsx` | Кнопки −5/−1/+1/+5 + ручной ввод, привязаны к **конкретному варианту** | "Быстрое управление остатками" |
| `ProductFormModal.tsx` | Полноэкранная на мобильном, пронумерованные шаги (1.Фото→2.Название→3.Цена→4.Размеры) | "Быстрое создание товара" |
| `ImageUploader.tsx` | Кнопки управления **всегда видны** (не hover-only — критично для тач-экранов), drag&drop на десктопе, `capture="environment"` для камеры на телефоне | "Удобно на телефоне" |
| `VariantMatrixEditor.tsx` | Карточки вместо таблицы (без горизонтального скролла), пошаговый выбор размер→цвет | Сетка размер×цвет как в Zara |
| `CategoriesView.tsx`, `EmployeesView.tsx`, `OrdersView.tsx`, `SalesView.tsx` | Карточные списки вместо таблиц везде | Консистентность |
| `SettingsView.tsx` | Модули системы (QR/доставка/Telegram-login/Payme — все `enabled:false`, заготовки), языки, общие настройки | — |
| `ChangeHistoryView.tsx` | Журнал из `ActivityLogService`, retention 90 дней | — |

**Важно:** записи в `ActivityLog` сейчас **не создаются автоматически** при CRUD-операциях (сервис существует, но не вызывается из `ProductService`/`EmployeeService` при изменениях) — это пробел, который стоит закрыть либо на frontend, либо как middleware на backend.

---

## 14. Что реализовано (полный чеклист)

- ✅ Чистая слоистая архитектура: Domain → DTO → Repository → Service → Hook → UI
- ✅ Dependency Injection через `RepositoryFactory` (готов к переключению local→api одной строкой)
- ✅ `ProductVariant` как отдельная сущность: своя цена/остаток/SKU/фото/статус наличия на каждую комбинацию размер×цвет
- ✅ Несколько вариантов с одинаковым размером, но разным цветом (M-чёрный и M-белый — независимые записи)
- ✅ Реальная загрузка фото с телефона/компьютера (сжатие через canvas, drag&drop, `capture="environment"`)
- ✅ Точечное изменение остатка варианта (`adjustVariantStock`) без пересборки SKU/фото
- ✅ Мультиязычность через URL-префиксы `/ru /uz /en` с middleware-редиректом
- ✅ Единый `Translation<T>` паттерн для Product/Category/Store/SEO
- ✅ SEO: `generateMetadata`, `canonical`, `hreflang` (с `x-default`), Open Graph, JSON-LD (`Product`/`CollectionPage`/`Organization`/`BreadcrumbList`), `sitemap.xml`, `robots.txt`
- ✅ 83 статически сгенерированные страницы (`generateStaticParams` для товаров и категорий × 3 языка)
- ✅ Разделение владелец/сотрудник: отдельные страницы входа, RBAC на уровне permissions
- ✅ Упрощённая mobile-first админка: плитки вместо таблиц, всегда видимые контролы, крупные тач-таргеты
- ✅ Полная сборка `next build` проходит без ошибок (0 TS errors)

## 15. Что осталось реализовать

- ❌ **FastAPI + PostgreSQL + SQLAlchemy + Alembic** — реальный backend
- ❌ **JWT + bcrypt/argon2 + RBAC на сервере** — сейчас всё на клиенте
- ❌ Реальная загрузка изображений на Cloudinary/S3 (сейчас base64 в localStorage)
- ❌ Docker / docker-compose для backend + Postgres + Redis
- ❌ Реальные аккаунты покупателей (сейчас только анонимный device-id для избранного)
- ❌ Soft-delete для Order/Employee/Customer/Review
- ❌ Автоматическая запись в `ActivityLog` при CRUD-операциях
- ❌ Telegram-уведомления, платёжные системы (Payme/Click) — заготовки модулей есть в `SettingsView`, логики нет
- ❌ Redis/Celery — для будущих фоновых задач (если понадобится)

---

## 16. Roadmap дальнейшей разработки

### Чат №2 (Backend) — следующие шаги по порядку
1. **Спроектировать SQLAlchemy-модели**, отражающие `core/domain/*.ts` 1:1 (этот документ — основа для маппинга)
2. **Alembic migrations** — начальная схема БД, учесть composite PK для `Favorite`, добавить `deleted_at` где нужно soft-delete
3. **FastAPI роуты**, повторяющие методы из `core/repositories/interfaces/*.ts` (это уже готовый контракт API)
4. **JWT-аутентификация**: `/api/auth/owner-login`, `/api/auth/login` (сотрудники) — формат ответа должен совпадать с `UserDTO`
5. **RBAC middleware** на основе `Permission`/`RoleName` из `Employee.ts`
6. **Сидинг БД** на основе `seedData.ts` (структура, не код)
7. **Docker-compose**: FastAPI + PostgreSQL + Redis
8. После готовности backend — вернуться в Чат №1 (Frontend), реализовать недостающие `Api*Repository` классы, переключить `RepositoryFactory.MODE` на `'api'`

### Чат №1 (Frontend) — независимые доработки, не блокирующие backend
- Автоматическая запись `ActivityLog` при CRUD
- Доработка `Money`-типа, если потребуется мультивалютность
- `barcode`/`weight`/`dimensions` на `ProductVariant`
- UI для модулей из `SettingsView` (сейчас только тумблеры-заготовки)

---

## 17. Как запустить локально (для проверки текущей версии)

```bash
npm install
npm run dev      # http://localhost:3000 → редирект на /ru

# Проверка сборки
npm run build && npm run start
```

**Тестовые URL:**
- `http://localhost:3000/ru`, `/uz`, `/en` — публичный сайт
- `http://localhost:3000/admin/owner-login` — вход владельца (см. раздел 9 для логина/пароля)
- `http://localhost:3000/admin/login` — вход сотрудника

---

*Документ подготовлен по фактическому состоянию кода на момент фиксации. Все пути и сигнатуры функций проверены напрямую в исходниках, не из памяти.*
