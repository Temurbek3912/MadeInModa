#!/usr/bin/env node
/**
 * Поставить настоящую фотографию на первый экран сайта.
 *
 *   cd frontend
 *   npm run hero:set -- "C:\Users\...\фото.jpg"
 *
 * Что делает с любым JPEG/PNG/WebP: поворачивает по метке камеры (EXIF), уменьшает до 2400px
 * по ширине (больше экрану не нужно), сохраняет как прогрессивный JPEG (≈0.3–0.7 МБ) в
 * `public/hero/hero.jpg` и ВЫБРАСЫВАЕТ все метаданные — в том числе координаты GPS, которые
 * телефон вшивает в снимок (иначе они ушли бы на публичный сайт). Код сайта менять не нужно.
 *
 * С 07.11.2026 первый экран по умолчанию показывает ЛОГОТИП (режим "logo" в `src/lib/hero-config.json`).
 * Эта команда после записи фото сама включает режим "photo" — отдельно ничего править не нужно.
 * Вернуть логотип вместо фото: `npm run hero:logo` (то же, что `--logo`; фото-файл при этом не трогается).
 *
 * Потом: пересобрать (`docker compose up -d --build`), в браузере Ctrl+F5 — картинки на сайте
 * кэшируются до 4 часов.
 *
 *   --out=путь     записать не в public/hero/hero.jpg, а в другое место (для проверки;
 *                  режим первого экрана при этом НЕ меняется)
 *   --dry-run      только сообщить размеры и предупреждения, ничего не записывать
 *   --logo         не трогать фото, а вернуть на первый экран логотип
 */
import { mkdirSync, statSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=')
const input = args.find((a) => !a.startsWith('--'))
const dryRun = args.includes('--dry-run')
const target = resolve(flag('out') ?? resolve(here, '..', 'public', 'hero', 'hero.jpg'))

const WIDTH = 2400
const configPath = resolve(here, '..', 'src', 'lib', 'hero-config.json')

/** Записать режим первого экрана ("logo" | "photo"), сохранив поясняющее поле `_note`. */
function setMode(mode) {
  const cfg = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : {}
  cfg.mode = mode
  writeFileSync(configPath, JSON.stringify(cfg, null, 2) + '\n')
}

if (args.includes('--logo')) {
  setMode('logo')
  console.log('Готово: на первом экране снова логотип (режим "logo" в src/lib/hero-config.json).')
  console.log('Дальше: пересоберите сайт и обновите страницу через Ctrl+F5.')
  process.exit(0)
}

if (!input) {
  console.error('Укажите фотографию: npm run hero:set -- путь/к/фото.jpg')
  process.exit(2)
}
if (!existsSync(input)) {
  console.error(`Файл не найден: ${input}`)
  process.exit(2)
}
if (['.heic', '.heif'].includes(extname(input).toLowerCase())) {
  console.error(
    'Это формат HEIC (так снимает iPhone) — программа его не читает.\n' +
      'Отправьте фото как JPEG (в iPhone: Настройки → Камера → Форматы → «Наиболее совместимый»,\n' +
      'или при отправке выберите «Фактические»/JPEG), либо пересохраните в JPEG.',
  )
  process.exit(2)
}

let meta
try {
  meta = await sharp(input).rotate().metadata()
} catch (e) {
  console.error(`Не удалось прочитать картинку: ${e.message}`)
  process.exit(2)
}

// после .rotate() ширина/высота — уже с учётом поворота камеры, но metadata() их не меняет;
// поэтому берём реальные размеры из обработанного буфера
const { info } = await sharp(input).rotate().toBuffer({ resolveWithObject: true })
const srcW = info.width
const srcH = info.height
const ratio = srcW / srcH
const warnings = []
if (srcW < 1600) warnings.push(`Мало пикселей (${srcW}px по ширине): на большом мониторе фото будет мягким. Лучше от 2400px.`)
if (ratio < 1.4) warnings.push(`Кадр почти квадратный или вертикальный (${srcW}×${srcH}): на компьютере сверху и снизу обрежется. Лучше горизонтальный, 3:2 или 16:9.`)

console.log(`Исходник: ${srcW}×${srcH}${meta.orientation && meta.orientation > 1 ? ' (повёрнут по метке камеры)' : ''}`)
for (const w of warnings) console.log(`Внимание: ${w}`)

if (dryRun) {
  console.log('Пробный запуск: ничего не записано.')
  process.exit(0)
}

mkdirSync(dirname(target), { recursive: true })
const out = await sharp(input)
  .rotate()
  .resize({ width: WIDTH, withoutEnlargement: true })
  .jpeg({ quality: 82, progressive: true, mozjpeg: true })
  .toFile(target) // метаданные (EXIF/GPS) sharp по умолчанию НЕ копирует

console.log(`Готово: ${target}`)
console.log(`Размер: ${out.width}×${out.height}, ${(statSync(target).size / 1024).toFixed(0)} КБ`)
if (flag('out') === undefined) {
  setMode('photo')
  console.log('Первый экран теперь показывает ФОТО (режим "photo" в src/lib/hero-config.json). Вернуть логотип: npm run hero:logo')
}
console.log('Дальше: пересоберите сайт и обновите страницу через Ctrl+F5.')
