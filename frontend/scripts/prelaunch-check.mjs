#!/usr/bin/env node
/**
 * «Что ещё не готово к запуску» — одна команда вместо ручного прохода по списку.
 *
 *   cd frontend
 *   npm run prelaunch                 # проверяет файлы сайта и ../.env, если он есть
 *   npm run prelaunch -- --env=/путь/к/.env     # другой .env (например, с сервера)
 *   npm run prelaunch -- --soft       # всегда код 0 (чтобы не ломать автосборку)
 *
 * Значения секретов НЕ печатаются — только «задано / не задано / слабое».
 * Ничего не меняет и никуда не отправляет.
 */
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const frontend = resolve(here, '..')
const repoRoot = resolve(frontend, '..')
const args = process.argv.slice(2)
const flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=')
const soft = args.includes('--soft')

// SHA-256 временной заглушки первого экрана (сгенерированный шёлк, 23.10.2026).
// Как только файл заменён настоящей фотографией (npm run hero:set), хэш другой.
const HERO_PLACEHOLDER_SHA256 = '1d8c692e6b76f42477f6dc3e2259fc15b5da6b0b140719e7988f2a6385faf0e6'

/** @type {{level:'must'|'should', ok:boolean, title:string, hint?:string}[]} */
const checks = []
const add = (level, ok, title, hint) => checks.push({ level, ok, title, hint })

// ---- 1. Реквизиты продавца (политика и оферта) -----------------------------------------------
{
  const p = resolve(frontend, 'src', 'lib', 'legal-entity.json')
  const j = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {}
  const filled = (k) => typeof j[k] === 'string' && j[k].trim() !== ''
  const missing = ['name', 'taxId', 'legalAddress', 'documentsUpdatedAt'].filter((k) => !filled(k))
  if (!filled('phone') && !filled('email')) missing.push('phone или email')
  add('must', missing.length === 0, 'Реквизиты продавца в «Политике» и «Оферте»',
    missing.length ? `не заполнено: ${missing.join(', ')} — файл frontend/src/lib/legal-entity.json` : undefined)
}

// ---- 2. Первый экран --------------------------------------------------------------------------
// С 07.11.2026 по умолчанию на первом экране ЛОГОТИП (src/lib/hero-config.json, "mode": "logo") — фото не обязательно.
// Если включён режим "photo", файл не должен быть временной заглушкой.
{
  const cfgPath = resolve(frontend, 'src', 'lib', 'hero-config.json')
  const mode = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')).mode : 'photo'
  if (mode === 'logo') {
    add('must', true, 'Первый экран: логотип (настоящее фото — по желанию: npm run hero:set -- путь/к/фото.jpg)')
  } else {
    const p = resolve(frontend, 'public', 'hero', 'hero.jpg')
    const exists = existsSync(p)
    const isPlaceholder = !exists || createHash('sha256').update(readFileSync(p)).digest('hex') === HERO_PLACEHOLDER_SHA256
    add('must', !isPlaceholder, 'Настоящее фото первого экрана',
      isPlaceholder ? 'сейчас временная заглушка — npm run hero:set -- путь/к/фото.jpg (или вернуть логотип: npm run hero:logo)' : undefined)
  }
}

// ---- 3. Настройки сервера (.env) --------------------------------------------------------------
const envPath = resolve(flag('env') ?? resolve(repoRoot, '.env'))
if (!existsSync(envPath)) {
  add('should', false, 'Файл настроек .env',
    `не найден (${envPath}). Если сайт запускается на другой машине — запустите проверку там или укажите --env=путь`)
} else {
  const env = {}
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  const has = (k) => (env[k] ?? '').trim() !== ''
  const isLocal = (u) => /(^|\/\/)(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(u)
  const isRealHttps = (u) => /^https:\/\//i.test(u) && !isLocal(u)

  const jwt = env.JWT_SECRET_KEY ?? ''
  add('must', jwt.length >= 32 && !/CHANGE_ME/i.test(jwt), 'JWT_SECRET_KEY — свой длинный случайный ключ',
    'python3 -c "import secrets; print(secrets.token_urlsafe(64))"')

  add('must', String(env.SEED_WITH_DEMO_DATA).toLowerCase() !== 'true' && String(env.SEED_WITH_FEATURE_DEMO_DATA).toLowerCase() !== 'true',
    'Демо-товары и демо-сотрудники выключены (SEED_WITH_DEMO_DATA=false)',
    'с true в базе появляются тестовые логины с известными паролями (admin123/manager123/seller123). Уже созданные убрать: docker compose exec backend python -m app.db.cleanup_demo')

  add('should', !has('OWNER_PASSWORD') || env.OWNER_PASSWORD.length >= 12, 'Пароль владельца (OWNER_PASSWORD) — длинный или пустой',
    'пустой — безопасно: пароль создастся случайный и один раз покажется в docker compose logs seed')

  const pgWeak = !has('POSTGRES_PASSWORD') || env.POSTGRES_PASSWORD === 'moda'
  const urlMismatch = has('DATABASE_URL') && has('POSTGRES_PASSWORD') && !env.DATABASE_URL.includes(`:${env.POSTGRES_PASSWORD}@`)
  add('must', !pgWeak && !urlMismatch, 'Пароль базы данных (POSTGRES_PASSWORD) не «moda» и совпадает с DATABASE_URL',
    urlMismatch ? 'пароль в POSTGRES_PASSWORD и в DATABASE_URL должен быть одним и тем же' : 'смените на длинный случайный; поменяйте его же внутри DATABASE_URL')

  const apiOk = isRealHttps(env.NEXT_PUBLIC_API_URL ?? '')
  add('must', apiOk, 'Адрес сайта/сервера — настоящий домен с HTTPS (NEXT_PUBLIC_API_URL)',
    'сейчас localhost или http: у посетителей сайт не заработает; после смены нужна пересборка')
  const corsList = (env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  add('must', corsList.length > 0 && corsList.every(isRealHttps), 'CORS_ORIGINS — только https-адреса сайта',
    'здесь адрес САЙТА (https://ваш-домен.uz), не сервера')
  add('must', isRealHttps(env.MEDIA_BASE_URL ?? ''), 'MEDIA_BASE_URL — настоящий домен с HTTPS', 'адрес, по которому браузер берёт фото товаров')

  add('should', has('STAFF_TELEGRAM_BOT_TOKEN') && has('STAFF_TELEGRAM_CHAT_ID'), 'Telegram-бот для сотрудников (уведомления о заказах)',
    has('TELEGRAM_BOT_TOKEN') || has('TELEGRAM_CHAT_ID')
      ? 'найдены СТАРЫЕ имена TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID — сервер их не читает, переименуйте в STAFF_…'
      : 'STAFF_TELEGRAM_BOT_TOKEN и STAFF_TELEGRAM_CHAT_ID (токен — у @BotFather)')
  add('should', has('CUSTOMER_TELEGRAM_BOT_TOKEN') && has('CUSTOMER_TELEGRAM_BOT_USERNAME') && has('CUSTOMER_TELEGRAM_WEBHOOK_SECRET'),
    'Telegram-бот для покупателей (+ регистрация вебхука на домене с HTTPS)',
    'CUSTOMER_TELEGRAM_BOT_TOKEN, …_BOT_USERNAME, …_WEBHOOK_SECRET; затем один раз setWebhook (см. ЗАПУСК-ЧЕКЛИСТ.md)')

  add('should', has('NEXT_PUBLIC_WHATSAPP_PHONE') || has('NEXT_PUBLIC_TELEGRAM_CONTACT_USERNAME'), 'Кнопка связи (WhatsApp или Telegram магазина)',
    'NEXT_PUBLIC_WHATSAPP_PHONE и/или NEXT_PUBLIC_TELEGRAM_CONTACT_USERNAME')
  add('should', has('SENTRY_DSN'), 'Отслеживание ошибок (SENTRY_DSN, бесплатный тариф)', 'необязательно, но без него о поломках узнаёте от покупателей')
}

// ---- вывод ------------------------------------------------------------------------------------
const tag = (c) => (c.ok ? '[ГОТОВО]    ' : c.level === 'must' ? '[НУЖНО]     ' : '[ЖЕЛАТЕЛЬНО]')
console.log('\nMade in Moda — что осталось до запуска\n')
for (const c of checks) {
  console.log(`${tag(c)} ${c.title}`)
  if (!c.ok && c.hint) console.log(`             → ${c.hint}`)
}
const mustLeft = checks.filter((c) => c.level === 'must' && !c.ok).length
const shouldLeft = checks.filter((c) => c.level === 'should' && !c.ok).length
console.log(`\nОбязательного не сделано: ${mustLeft}. Желательного: ${shouldLeft}.`)
console.log('Проверка не заменяет юриста (тексты оферты и политики) и не проверяет сам сервер — только файлы и настройки.\n')
process.exit(mustLeft > 0 && !soft ? 1 : 0)
