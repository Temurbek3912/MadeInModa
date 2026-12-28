// Production readiness (2026-07-30): NEXT_PUBLIC_* переменные вшиваются в
// клиентский JS НА ЭТАПЕ СБОРКИ и не могут быть переопределены в рантайме
// контейнера (см. комментарий в Dockerfile). Если реальный `next build`
// (NODE_ENV=production) запущен без явного NEXT_PUBLIC_API_URL, а
// NEXT_PUBLIC_REPO_MODE не 'local' — сайт молча соберётся с адресом
// http://localhost:8000, который у КАЖДОГО постороннего посетителя
// (в т.ч. на телефоне) указывает на его собственное устройство, а не на
// ваш сервер. Раньше это происходило абсолютно тихо — сборка проходила
// успешно, и первым, кто замечал проблему, оказывался покупатель на
// телефоне. Теперь сборка явно падает с понятным сообщением.
if (
  process.env.NODE_ENV === 'production' &&
  process.env.NEXT_PUBLIC_REPO_MODE !== 'local' &&
  !process.env.NEXT_PUBLIC_API_URL
) {
  throw new Error(
    '\n\n[Production build остановлена] NEXT_PUBLIC_API_URL не задан.\n' +
    'Без него сайт соберётся с адресом backend по умолчанию (http://localhost:8000),\n' +
    'который будет указывать на устройство КАЖДОГО посетителя, а не на ваш сервер —\n' +
    'сайт будет выглядеть полностью нерабочим для всех, кроме вашей машины.\n\n' +
    'Задайте реальный публичный адрес backend, например:\n' +
    '  NEXT_PUBLIC_API_URL=https://api.madeinmoda.uz/api/v1 npm run build\n' +
    'или через --build-arg в Dockerfile.\n' +
    'Если сайт действительно должен работать без backend (демо-режим),\n' +
    'задайте NEXT_PUBLIC_REPO_MODE=local, чтобы отключить эту проверку.\n'
  )
}

/**
 * 29.09.2026: раньше домен backend'а для next/image был зашит руками
 * только как 'localhost'/'backend' (следующие два паттерна ниже) — на
 * реальном домене после деплоя (например api.madeinmoda.uz) next/image
 * молча отказался бы показывать фото с него, пока кто-то не вспомнит
 * вручную дописать сюда ещё один паттерн. Теперь источник правды один —
 * NEXT_PUBLIC_API_URL (та же переменная, что уже отвечает за сам адрес
 * backend'а, см. httpClient.ts и lib/media.ts) — паттерн выводится из неё
 * автоматически, вручную редактировать этот файл при смене домена/порта
 * backend'а больше не нужно.
 */
function apiHostPattern() {
  const raw = process.env.NEXT_PUBLIC_API_URL
  if (!raw) return null
  try {
    const u = new URL(raw)
    return { protocol: u.protocol.replace(':', ''), hostname: u.hostname, ...(u.port ? { port: u.port } : {}) }
  } catch {
    return null
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 10.11.2026: `NEXT_OUTPUT=standalone` включает только Dockerfile (этап builder). Тогда `next build` кладёт в
  // `.next/standalone` готовый сервер с ТОЛЬКО нужными модулями (`node server.js`), и образ не тащит весь node_modules
  // с dev-зависимостями (typescript, tailwind, playwright…). Без переменной (npm run dev/build/start, e2e, Lighthouse)
  // поведение прежнее — `next start` работает как раньше.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' } : {}),
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.unsplash.com' },
      { protocol: 'https', hostname: '**.cloudinary.com' },
      { protocol: 'https', hostname: 'localhost' },
      // 2026-07: аватарки профиля Google (вход покупателей через Google).
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      // Интеграция frontend+backend: локальная раздача медиа backend'а
      // (app/repositories/filesystem/image_storage.py) в dev-режиме —
      // http, не https, порт FastAPI по умолчанию. Оставлены как явные
      // записи для случаев, когда NEXT_PUBLIC_API_URL не задан (dev без
      // .env) — apiHostPattern() ниже их не заменяет, а дополняет.
      { protocol: 'http', hostname: 'localhost', port: '8000' },
      { protocol: 'http', hostname: 'backend', port: '8000' },
      ...(apiHostPattern() ? [apiHostPattern()] : []),
    ],
  },
  async headers() {
    // 10.11.2026: файлы из public/ Next отдаёт с `Cache-Control: public, max-age=0` — браузер перепроверял логотипы
    // (35 КБ × несколько), фото и картинки при КАЖДОМ визите. Ставим сутки + stale-while-revalidate на неделю: достаточно
    // долго, чтобы повторный визит не качал их заново, и достаточно коротко, чтобы замену файла (например, фото первого
    // экрана через `npm run hero:set`) увидели в течение дня. `/_next/static/*` Next кэширует вечно сам — его не трогаем.
    const PUBLIC_ASSET_CACHE = 'public, max-age=86400, stale-while-revalidate=604800'
    return [
      ...['/brand/:path*', '/hero/:path*', '/demo-products/:path*'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: PUBLIC_ASSET_CACHE }],
      })),
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
        ],
      },
    ]
  },
}

module.exports = nextConfig
