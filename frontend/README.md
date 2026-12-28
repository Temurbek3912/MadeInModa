# Made in Moda — Frontend

Премиальная fashion e-commerce платформа для магазина Made in Moda
(Фергана, Узбекистан). Next.js 16 (App Router) + TypeScript + Tailwind CSS.

**Общий контекст проекта, история решений и что уже сделано — см.
`/CLAUDE.md` и `/changelog/README.md` (список всех записей) в корне репозитория.**
Этот файл — только про сам frontend: структура, запуск, тестовые данные.

---

## Быстрый старт

Полная инструкция (что установить, как запустить весь проект целиком) —
`/HOW-TO-RUN-LOCALLY.md` в корне. Коротко для одного только frontend
(backend уже где-то запущен, локально или в Docker):

```bash
cd frontend
npm install
cp .env.local.example .env.local   # проверьте NEXT_PUBLIC_API_URL
npm run dev
```

- Сайт: http://localhost:3000
- Вход сотрудника: http://localhost:3000/admin/login
- Вход владельца: http://localhost:3000/admin/owner-login

## Два режима работы

Переключаются переменной `NEXT_PUBLIC_REPO_MODE` (`.env.local`):

- **`api`** (по умолчанию, реальное использование) — реальный backend,
  реальная БД. Владелец и сотрудники создаются на backend (`python -m
  app.db.seed`, см. `backend/README.md`) — их логины/пароли НЕ в коде
  frontend.
- **`local`** — офлайн-демо без backend вообще, данные в
  `localStorage` браузера. Только для быстрого просмотра интерфейса без
  разворачивания backend. Тестовые данные ниже относятся ТОЛЬКО к этому
  режиму.

### Тестовые данные режима `local`

| Логин | Пароль | Роль |
|---|---|---|
| `owner` | `moda2025owner` | Владелец |
| `dilnoza.admin` | `admin123` | Администратор |
| `shahzoda.m1` | `manager123` | Менеджер |
| `ozoda.seller1` | `seller123` | Продавец |

2FA в режиме `local` не поддержана (нет backend, который бы её хранил и
проверял) — `TotpSection.tsx` честно сообщает об этом вместо притворной
имитации.

---

## Структура проекта

```
src/
├── app/
│   ├── layout.tsx                      # Только <html>/<body>, без Header/Footer/аналитики
│   ├── [locale]/                       # ru / uz / en — весь публичный сайт
│   │   ├── layout.tsx                   # Header + Footer + CartDrawer + Analytics + CookieConsentBanner
│   │   ├── page.tsx                      # Главная
│   │   ├── catalog/, catalog/[category]/, product/[slug]/
│   │   ├── checkout/, track/, wishlist/, account/, stores/, about/
│   │   └── info/{payment,delivery,returns,size-guide,privacy,oferta}/
│   │
│   └── admin/                          # Админка — НЕ внутри [locale], без Header/Footer сайта
│       ├── page.tsx                     # Оболочка админки (AdminGuard + сайдбар + роутинг разделов)
│       ├── login/page.tsx               # Вход сотрудника (+ шаг 2FA)
│       └── owner-login/page.tsx         # Вход владельца (+ шаг 2FA)
│
├── components/
│   ├── layout/          Header (поиск с автодополнением, тема), Footer, CartDrawer
│   ├── home/             Секции главной
│   ├── product/           RecentlyViewedSection, ReviewsSection (похожие товары и галерея с zoom — прямо в app/[locale]/product/[slug]/ProductPageClient.tsx)
│   ├── catalog/
│   │   └── CatalogView.tsx      # Общая логика каталога, принимает presetFilters
│   ├── ui/               ProductCard и т.п.
│   └── admin/
│       ├── AdminGuard.tsx, AdminSidebar.tsx, AdminTopbar.tsx
│       ├── DashboardView.tsx      # + график выручки (recharts)
│       ├── ProductsView.tsx, ProductFormModal.tsx, CategoriesView.tsx
│       ├── OrdersView.tsx          # + фильтр по датам, экспорт CSV, отметка оплаты
│       ├── EmployeesView.tsx        # + завершение сессий сотрудника
│       ├── MyAccountModal.tsx        # Смена пароля, выйти отовсюду, 2FA
│       ├── TotpChallengeForm.tsx, TotpSection.tsx
│       ├── SalesView.tsx, SettingsView.tsx, ChangeHistoryView.tsx
│       └── Skeleton.tsx              # Переиспользуемые состояния загрузки
│
├── core/                              # Слоистая архитектура — см. /CLAUDE.md
│   ├── domain/          Типы: Order, Product, Employee, Permission и т.д.
│   ├── services/          Service-слой (AuthService, OrderService, ProductService...)
│   └── repositories/
│       ├── interfaces/    Контракты (I*Repository)
│       ├── api/            Реализация через реальный backend
│       └── local/           Реализация через localStorage (офлайн-демо)
│
├── hooks/                             # useAuth, useOrders, useProducts, useCookieConsent,
│                                       # useNewOrderNotifications, useRecentlyViewed и т.д.
├── lib/
│   ├── i18n.ts             RU/UZ/EN переводы интерфейса
│   ├── csv.ts               Экспорт в CSV (с BOM для кириллицы в Excel)
│   ├── seo/                  JSON-LD структурированные данные
│   └── ui-store.ts            Тема (светлая/тёмная), корзина — zustand+persist
└── styles/globals.css
```

Переводы товаров/категорий вводятся вручную в 3 вкладках при создании в
админке — автоматического AI-перевода нет. Если перевод не заполнен, сайт
показывает русскую версию.

---

## Проверка (обязательно перед тем, как считать готовым)

```bash
npm ci
npx tsc --noEmit
NEXT_PUBLIC_REPO_MODE=local npm run build
npm audit
```

E2E-тест — `e2e/` (Playwright), критичный путь поиск → товар → корзина →
чекаут.
