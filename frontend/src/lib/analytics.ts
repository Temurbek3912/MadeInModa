/**
 * Фаза 2 бэклога, п.9 (2026-07): подключение бесплатной аналитики.
 *
 * Сами теги подключаются в <Analytics /> (см. Analytics.tsx в этой же
 * папке) — только если заданы переменные окружения (см. .env.local.example),
 * иначе ничего не подключается вообще (тот же принцип, что у SENTRY_DSN
 * на backend — пусто по умолчанию, ничего не ломается).
 *
 * Здесь — функции для отправки СОБЫТИЙ (не просто визитов): GA4/Метрика
 * сами по себе видят только "кто-то зашёл на сайт", а для ответа на вопрос
 * "какие каналы реально приводят ПОКУПАТЕЛЕЙ" нужно явно сообщить им о
 * состоявшемся заказе — это и есть trackPurchase() ниже, вызывается один
 * раз из CheckoutPageClient.tsx после успешного оформления.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
    ym?: (...args: unknown[]) => void
  }
}

interface PurchaseInfo {
  orderNumber: string
  total: number
}

/**
 * Безопасно вызывать всегда — если аналитика не настроена (нет env-переменных,
 * скрипты не подключены), window.gtag/window.ym просто не существуют, и
 * функция молча ничего не делает. Никогда не бросает ошибку и не блокирует
 * оформление заказа, даже если аналитика недоступна/заблокирована
 * блокировщиком рекламы у покупателя.
 */
export function trackPurchase({ orderNumber, total }: PurchaseInfo): void {
  try {
    window.gtag?.('event', 'purchase', {
      transaction_id: orderNumber,
      value: total,
      currency: 'UZS',
    })
    window.ym?.(getYandexMetrikaId(), 'reachGoal', 'purchase', { order_price: total })
  } catch {
    // Аналитика никогда не должна ломать реальную покупку — молча игнорируем.
  }
}

function getYandexMetrikaId(): number | undefined {
  const id = process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID
  return id ? Number(id) : undefined
}
