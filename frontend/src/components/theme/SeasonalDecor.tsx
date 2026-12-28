'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useDecor } from '@/components/theme/decor/DecorProvider'
import { useUIStore } from '@/lib/ui-store'

/**
 * 2026-08-11 — Phase B2 (сезоны) + Phase C (праздники). 2026-08-28 — три
 * правки по ТЗ владельца, которые остаются ОБЯЗАТЕЛЬНЫМИ ограничениями для
 * любой следующей версии этого файла:
 *
 * 1. СТРОГО ОДНА ТЕМА ОДНОВРЕМЕННО — праздник полностью замещает фигуру
 *    сезона, никогда не подмешивается к ней. Исключение по количеству
 *    (День Памяти — см. п.3), не по смешению.
 * 2. Открытая вкладка должна сама узнавать о смене сезона/праздника в
 *    админке без ручной перезагрузки — лёгкий поллинг, не WebSocket.
 * 3. У каждой фигуры — два варианта цвета (светлая/тёмная тема сайта),
 *    подобранные под контраст ≥3:1 к `--white` в обеих темах. День Памяти
 *    (мак) — тема скорби, не праздника: деликатность через МЕНЬШЕЕ
 *    количество частиц, не через более тусклый/мелкий рисунок.
 *
 * 2026-10-11 — владелец прямым текстом попросил сделать оформление
 * заметно наряднее ("побольше элементов, анимации, высший уровень"),
 * с разрешением спорить и советовать. Четыре адресованных пункта:
 *
 * A) ГЛУБИНА. Раньше был один плоский слой частиц одного размера. Теперь
 *    три слоя (back/mid/front) с разным размером/скоростью/резкостью —
 *    задний чуть расфокусирован (`filter: blur`) и медленнее, передний
 *    крупнее и быстрее. Это даёт ощущение объёма почти бесплатно по CPU
 *    (один `filter` на слой-контейнер, не на каждую частицу).
 * B) РАЗНООБРАЗИЕ ФОРМ. Каждая тема теперь не один повторяющийся символ,
 *    а 2-3 варианта формы одного семейства (напр. у снега — кружевная
 *    снежинка, гранёный кристалл, мелкая пыль) — выбираются случайно на
 *    частицу. Это НЕ смешение тем (п.1 выше не нарушен) — варианты всегда
 *    одного семейства одной активной темы.
 * C) АТМОСФЕРА. Два новых слоя, оба дешёвые по рендеру:
 *    - мерцающие точки (`seasonal-twinkle`) — не падают, просто
 *      пульсируют, как блики/гирлянда;
 *    - угловое свечение (`has-glow`, через ::before/::after контейнера —
 *      0 дополнительных DOM-узлов) в тон теме, с едва заметной пульсацией.
 *    У Дня Памяти ОБА этих слоя намеренно ОТКЛЮЧЕНЫ — день скорби не
 *    должен мерцать и светиться, см. функцию `buildLayers` ниже.
 * D) ПРОИЗВОДИТЕЛЬНОСТЬ НА БЮДЖЕТНЫХ ТЕЛЕФОНАХ. Больше частиц = больше
 *    paint-нагрузки, а заметная часть покупателей в Фергане заходит с
 *    недорогих Android-телефонов. Поэтому: (а) на экранах ≤640px общее
 *    количество частиц сокращено вдвое с небольшим (`MOBILE_COUNT_MUL`),
 *    а не просто "то же самое, но мельче"; (б) анимация ставится на паузу
 *    (`is-paused`), когда вкладка не активна (`visibilitychange`) — не
 *    жжёт батарею в фоне; (в) `prefers-reduced-motion` по-прежнему
 *    уважается полностью (мерцание и пульсация свечения тоже замирают,
 *    не только падающие частицы). Это всё ещё чистый SVG/CSS (transform +
 *    opacity, GPU-слой через `will-change`) — никакого canvas/WebGL,
 *    тот же принцип, что и раньше.
 *
 * `aria-hidden` — декоративный слой, скринридеру в нём делать нечего.
 */

type FallingSeason = 'winter' | 'autumn' | 'spring'
type Shape = 'snowflake' | 'leaf' | 'petal' | 'sparkle' | 'star' | 'mimosa' | 'tulip' | 'poppy' | 'crescent' | 'flagStar' | 'blossom'
type Layer = 'back' | 'mid' | 'front'

// См. пункт D выше — мобильным экранам отдаём заметно меньше частиц, не
// просто уменьшенную копию десктопной плотности.
const MOBILE_COUNT_MUL = 0.56
/** 28.10.2026, по просьбе владельца («декор слишком большой, пусть будет мелким — внимание на товарах»):
 *  общий множитель размера падающих частиц. Было крупное (до 40px у переднего слоя), стало ~вдвое мельче. */
const PARTICLE_SIZE_MUL = 0.55
const MOBILE_BREAKPOINT = '(max-width: 640px)'

const LAYER_CONFIG: Record<Layer, { sizeMul: number; durationMul: number; opacityMul: number; blurPx: number; share: number }> = {
  back:  { sizeMul: 0.58, durationMul: 1.35, opacityMul: 0.6,  blurPx: 1.6, share: 0.4 },
  mid:   { sizeMul: 1.0,  durationMul: 1.0,  opacityMul: 1.0,  blurPx: 0,   share: 0.35 },
  front: { sizeMul: 1.48, durationMul: 0.72, opacityMul: 1.12, blurPx: 0,   share: 0.25 },
}

/** Суммарное количество частиц на десктопе (до разбивки на 3 слоя и до мобильного множителя). */
const FALLING_TOTAL: Record<FallingSeason, { total: number; sizeRange: [number, number]; durationRange: [number, number] }> = {
  // 29.10.2026, владелец: «количество декора тоже уменьшить, внимание на товарах». Было 44/36/34/28 —
  // стало вдвое меньше: у премиальных витрин летящий декор — редкая россыпь, а не метель.
  winter: { total: 22, sizeRange: [13, 23], durationRange: [9, 16] },
  autumn: { total: 18, sizeRange: [17, 27], durationRange: [7, 13] },
  spring: { total: 17, sizeRange: [15, 23], durationRange: [8, 14] },
}
const SUMMER_TOTAL = { total: 14, sizeRange: [10, 17] as [number, number], durationRange: [6, 11] as [number, number] }

const HOLIDAY_ACCENT: Record<string, { shape: Shape; countOverride?: number }> = {
  new_year: { shape: 'star' },
  womens_day: { shape: 'mimosa' },
  navruz: { shape: 'tulip' },
  memorial_day: { shape: 'poppy', countOverride: 8 },
  roza_hayit: { shape: 'crescent' },
  qurbon_hayit: { shape: 'crescent' },
  independence_day: { shape: 'flagStar' },
  teachers_day: { shape: 'blossom' },
  constitution_day: { shape: 'flagStar' },
}

/** Цвета для углового свечения и мерцающих точек — [светлый тон, глубокий тон]. День Памяти намеренно отсутствует (см. докстринг, пункт C). */
const SEASON_GLOW: Record<FallingSeason | 'summer', [string, string]> = {
  winter: ['#BFE0F2', '#2E5775'],
  autumn: ['#F0B77A', '#6B3A14'],
  spring: ['#F5B8C4', '#7A3348'],
  summer: ['#FCE2A0', '#8C6A1E'],
}
const HOLIDAY_GLOW: Partial<Record<string, [string, string]>> = {
  new_year: ['#F6C453', '#8C6A1E'],
  womens_day: ['#F6C453', '#AD4A62'],
  navruz: ['#D64545', '#4E7A3C'],
  roza_hayit: ['#E8B93F', '#8C6A1E'],
  qurbon_hayit: ['#E8B93F', '#8C6A1E'],
  independence_day: ['#0099B5', '#00697D'],
  teachers_day: ['#F5B8C4', '#AD4A62'],
  constitution_day: ['#0099B5', '#00697D'],
}

function rgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '')
  const r = parseInt(h.substring(0, 2), 16)
  const g = parseInt(h.substring(2, 4), 16)
  const b = parseInt(h.substring(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

interface ShapeProps {
  size: number
  /** true — сейчас светлая тема сайта. */
  light: boolean
}

/* ───────────────────────── Формы: зима ───────────────────────── */

function SnowflakeLace({ size, light }: ShapeProps) {
  const color = light ? '#3D6C8E' : '#FFFFFF'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.3" strokeLinecap="round" opacity={light ? 0.92 : 0.85}>
      <path d="M12 2v20M4 7l16 10M20 7L4 17" />
      <path d="M12 5.2l-1.6 1M12 5.2l1.6 1M12 18.8l-1.6-1M12 18.8l1.6-1" />
      <path d="M6.3 8l.5 1.8M6.3 8l-1.9.3M17.7 16l-.5-1.8M17.7 16l1.9-.3" />
    </svg>
  )
}

function SnowflakeCrystal({ size, light }: ShapeProps) {
  const fill = light ? 'url(#grad-snow-crystal-light)' : 'url(#grad-snow-crystal-dark)'
  const edge = light ? '#F5FBFF' : '#DCEFFA'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.92 : 0.9}>
      <polygon points="12,2 18,7 18,17 12,22 6,17 6,7" fill={fill} stroke={edge} strokeWidth="0.5" />
      <line x1="12" y1="2" x2="12" y2="22" stroke={edge} strokeWidth="0.4" opacity="0.6" />
      <line x1="6" y1="7" x2="18" y2="17" stroke={edge} strokeWidth="0.4" opacity="0.5" />
      <line x1="18" y1="7" x2="6" y2="17" stroke={edge} strokeWidth="0.4" opacity="0.5" />
    </svg>
  )
}

function SnowDust({ size, light }: ShapeProps) {
  const fill = light ? '#5A86A8' : '#FFFFFF'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.68 : 0.55}>
      <circle cx="12" cy="12" r="4" fill={fill} />
    </svg>
  )
}

/* ───────────────────────── Формы: осень ───────────────────────── */

function MapleLeaf({ size, light }: ShapeProps) {
  const fill = light ? 'url(#grad-leaf-light)' : 'url(#grad-leaf-dark)'
  const vein = light ? '#5C2F10' : '#8A5423'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.92 : 0.85}>
      <path d="M20 4C10 4 4 10 4 20c10 0 16-6 16-16z" fill={fill} />
      <path d="M6 18L18 6" stroke={vein} strokeWidth="0.8" fill="none" />
    </svg>
  )
}

function OakLeaf({ size, light }: ShapeProps) {
  const fill = light ? 'url(#grad-leaf-light)' : 'url(#grad-leaf-dark)'
  const vein = light ? '#5C2F10' : '#8A5423'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.9 : 0.82}>
      <path d="M12 2c3 2 5 5 5 8 0 2-1 3-1 3 2 0 4 1 4 3 0 2-2 3-4 3-1 2-2.5 3-4 3s-3-1-4-3c-2 0-4-1-4-3 0-2 2-3 4-3 0 0-1-1-1-3 0-3 2-6 5-8z" fill={fill} />
      <path d="M12 6v14" stroke={vein} strokeWidth="0.7" fill="none" />
    </svg>
  )
}

function AutumnEmber({ size, light }: ShapeProps) {
  const fill = light ? '#A6760F' : '#F6C453'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.6 : 0.5}>
      <circle cx="12" cy="12" r="3.2" fill={fill} />
    </svg>
  )
}

/* ───────────────────────── Формы: весна ───────────────────────── */

function SpringPetal({ size, light }: ShapeProps) {
  const fill = light ? 'url(#grad-petal-light)' : 'url(#grad-petal-dark)'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.94 : 0.85}>
      <ellipse cx="12" cy="12" rx="6" ry="10" transform="rotate(45 12 12)" fill={fill} />
    </svg>
  )
}

function PetalCluster({ size, light }: ShapeProps) {
  const fill = light ? 'url(#grad-petal-light)' : 'url(#grad-petal-dark)'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.92 : 0.84}>
      <ellipse cx="12" cy="7" rx="3.4" ry="5.2" fill={fill} />
      <ellipse cx="7.5" cy="14" rx="3.4" ry="5.2" fill={fill} transform="rotate(-35 7.5 14)" />
      <ellipse cx="16.5" cy="14" rx="3.4" ry="5.2" fill={fill} transform="rotate(35 16.5 14)" />
    </svg>
  )
}

function SpringBud({ size, light }: ShapeProps) {
  const fill = light ? '#AD4A62' : '#F5B8C4'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.65 : 0.55}>
      <circle cx="12" cy="12" r="3" fill={fill} />
    </svg>
  )
}

/* ───────────────────────── Формы: лето ───────────────────────── */

function SummerSparkle({ size, light }: ShapeProps) {
  const fill = light ? 'url(#grad-warm-gold-light)' : 'url(#grad-warm-gold-dark)'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.88 : 0.75}>
      <path d="M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z" fill={fill} />
    </svg>
  )
}

/** Мягкий расфокусированный блик — "боке", премиальный editorial-приём для летнего слоя. */
function SummerBokeh({ size, light }: ShapeProps) {
  const fill = light ? 'url(#grad-warm-gold-light)' : 'url(#grad-warm-gold-dark)'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.45 : 0.38}>
      <circle cx="12" cy="12" r="8" fill={fill} />
    </svg>
  )
}

/* ───────────────────────── Формы: праздники ───────────────────────── */

function NewYearStar({ size, light }: ShapeProps) {
  const fill = light ? '#A6760F' : '#E8B93F'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} opacity={light ? 0.92 : 0.9}>
      <path d="M12 1l2.9 6.9 7.1.7-5.4 4.8 1.7 7-6.3-3.9-6.3 3.9 1.7-7L2 8.6l7.1-.7z" />
    </svg>
  )
}

function Mimosa({ size, light }: ShapeProps) {
  const bud = light ? '#A6760F' : '#F6C453'
  const stem = light ? '#4F6B3B' : '#7A9B57'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.95 : 0.9}>
      <path d="M12 10v11" stroke={stem} strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="12" cy="6" r="3.4" fill={bud} />
      <circle cx="7" cy="9" r="2.6" fill={bud} />
      <circle cx="17" cy="9" r="2.6" fill={bud} />
    </svg>
  )
}

function Tulip({ size }: ShapeProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={0.9}>
      <path d="M12 22V12" stroke="#4E7A3C" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M12 4c-2.5 1-4 3.2-4 5.6 0 1.8 1 3 4 3s4-1.2 4-3C16 7.2 14.5 5 12 4z" fill="#D64545" />
      <path d="M12 4c-1.3 1.6-1.8 3.3-1.8 4.8" stroke="#A8302F" strokeWidth="0.6" fill="none" />
      <path d="M12 4c1.3 1.6 1.8 3.3 1.8 4.8" stroke="#A8302F" strokeWidth="0.6" fill="none" />
    </svg>
  )
}

/**
 * День Памяти и Почестей — красный мак. Нарочно БЕЗ второго варианта формы
 * и без слоёв атмосферы (см. докстринг файла, пункт C) — деликатность
 * этой темы важнее "побольше элементов".
 */
function Poppy({ size, light }: ShapeProps) {
  const outer = light ? '#B23A2E' : '#D9614E'
  const inner = light ? '#96261D' : '#BD4D3D'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.75 : 0.85}>
      <path d="M12 12c0-4 1.6-7 3.6-7 1.4 0 2.4 1.3 2.4 3 0 3-2.6 4-6 4z" fill={outer} />
      <path d="M12 12c0-4-1.6-7-3.6-7-1.4 0-2.4 1.3-2.4 3 0 3 2.6 4 6 4z" fill={outer} />
      <path d="M12 12c-3 1.4-5 3.6-5 5.6 0 1.3 1 2.4 2.4 2.4 2.6 0 3.4-3.6 2.6-8z" fill={inner} />
      <path d="M12 12c3 1.4 5 3.6 5 5.6 0 1.3-1 2.4-2.4 2.4-2.6 0-3.4-3.6-2.6-8z" fill={inner} />
      <circle cx="12" cy="12" r="1.6" fill="#2B2118" />
    </svg>
  )
}

function Crescent({ size, light }: ShapeProps) {
  const fill = light ? '#A6760F' : '#E8B93F'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? 0.92 : 0.85}>
      <path d="M14.5 3.5A8.5 8.5 0 1 0 14.5 20.5 10.5 10.5 0 1 1 14.5 3.5z" fill={fill} />
      <path d="M19 5.5l0.6 1.6 1.6 0.6-1.6 0.6L19 10l-0.6-1.7-1.6-0.6 1.6-0.6z" fill={fill} />
    </svg>
  )
}

function FlagStar({ size, light }: ShapeProps) {
  const fill = light ? '#00697D' : '#0099B5'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} opacity={0.85}>
      <path d="M12 1l2.9 6.9 7.1.7-5.4 4.8 1.7 7-6.3-3.9-6.3 3.9 1.7-7L2 8.6l7.1-.7z" />
    </svg>
  )
}

function Blossom({ size, light }: ShapeProps) {
  const fill = light ? '#AD4A62' : '#F5B8C4'
  const center = light ? '#B85A2E' : '#E8935F'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} opacity={light ? 0.92 : 0.85}>
      <circle cx="12" cy="6" r="3" />
      <circle cx="17" cy="10" r="3" />
      <circle cx="15" cy="16" r="3" />
      <circle cx="9" cy="16" r="3" />
      <circle cx="7" cy="10" r="3" />
      <circle cx="12" cy="12" r="2" fill={center} />
    </svg>
  )
}

/** Общий "блик"-компаньон для праздничных фигур — даёт второй вариант без отдельного компонента на каждый праздник. */
function makeGlowDot(colorLight: string, colorDark: string, opacityLight = 0.55, opacityDark = 0.45) {
  return function GlowDot({ size, light }: ShapeProps) {
    const fill = light ? colorLight : colorDark
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" opacity={light ? opacityLight : opacityDark}>
        <circle cx="12" cy="12" r="5" fill={fill} />
      </svg>
    )
  }
}
const NewYearGlow = makeGlowDot('#A6760F', '#F6C453')
const MimosaGlow = makeGlowDot('#A6760F', '#F6C453', 0.5, 0.4)
const TulipGlow = makeGlowDot('#D64545', '#D64545', 0.42, 0.4)
const CrescentGlow = makeGlowDot('#A6760F', '#E8B93F')
const FlagGlow = makeGlowDot('#00697D', '#0099B5')
const BlossomGlow = makeGlowDot('#AD4A62', '#F5B8C4')

const SHAPES: Record<Shape, Array<(props: ShapeProps) => React.ReactElement>> = {
  snowflake: [SnowflakeLace, SnowflakeCrystal, SnowDust],
  leaf: [MapleLeaf, OakLeaf, AutumnEmber],
  petal: [SpringPetal, PetalCluster, SpringBud],
  sparkle: [SummerSparkle, SummerBokeh],
  star: [NewYearStar, NewYearGlow],
  mimosa: [Mimosa, MimosaGlow],
  tulip: [Tulip, TulipGlow],
  poppy: [Poppy],
  crescent: [Crescent, CrescentGlow],
  flagStar: [FlagStar, FlagGlow],
  blossom: [Blossom, BlossomGlow],
}

/** Общие градиенты, на которые ссылаются формы выше (`url(#...)`)  — рендерятся один раз, см. `<DecorDefs />`. */
function DecorDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <linearGradient id="grad-snow-crystal-light" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#BFE0F2" /><stop offset="100%" stopColor="#4A7A9E" />
        </linearGradient>
        <linearGradient id="grad-snow-crystal-dark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" /><stop offset="100%" stopColor="#BFE0F2" />
        </linearGradient>
        <linearGradient id="grad-leaf-light" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C97B3D" /><stop offset="100%" stopColor="#7A3712" />
        </linearGradient>
        <linearGradient id="grad-leaf-dark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F0B77A" /><stop offset="100%" stopColor="#C97B3D" />
        </linearGradient>
        <linearGradient id="grad-petal-light" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D98CA0" /><stop offset="100%" stopColor="#8C3E52" />
        </linearGradient>
        <linearGradient id="grad-petal-dark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FBD8E0" /><stop offset="100%" stopColor="#F5B8C4" />
        </linearGradient>
        <linearGradient id="grad-warm-gold-light" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D9A93B" /><stop offset="100%" stopColor="#8C6A1E" />
        </linearGradient>
        <linearGradient id="grad-warm-gold-dark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FCE2A0" /><stop offset="100%" stopColor="#E8B93F" />
        </linearGradient>
      </defs>
    </svg>
  )
}

interface ParticleSpec {
  left: number
  delay: number
  duration: number
  size: number
  sway: number
  rotateDir: 1 | -1
  opacityTarget: number
  variant: number
}

function generateLayerParticles(
  count: number,
  sizeRange: [number, number],
  durationRange: [number, number],
  layerCfg: { sizeMul: number; durationMul: number; opacityMul: number },
  variantCount: number
): ParticleSpec[] {
  return Array.from({ length: count }, () => {
    const dur = (durationRange[0] + Math.random() * (durationRange[1] - durationRange[0])) * layerCfg.durationMul
    return {
      left: Math.random() * 100,
      // Отрицательная задержка — часть частиц "уже в полёте" при монтировании.
      delay: -Math.random() * dur,
      duration: dur,
      size: (sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0])) * layerCfg.sizeMul * PARTICLE_SIZE_MUL,
      sway: 14 + Math.random() * 22,
      rotateDir: Math.random() < 0.5 ? 1 : -1,
      opacityTarget: Math.min(0.95, (0.68 + Math.random() * 0.22) * layerCfg.opacityMul),
      variant: Math.floor(Math.random() * variantCount),
    }
  })
}

interface TwinklePoint {
  left: number
  top: number
  size: number
  duration: number
  delay: number
}

function generateTwinkle(count: number): TwinklePoint[] {
  return Array.from({ length: count }, () => ({
    left: Math.random() * 100,
    top: Math.random() * 82,
    size: 2 + Math.random() * 3,
    duration: 2.4 + Math.random() * 3,
    delay: -Math.random() * 5,
  }))
}

export default function SeasonalDecor() {
  // Тему сайта и опрос раз в минуту теперь ведёт общий DecorProvider (25.10.2026).
  const { theme } = useDecor()
  const uiTheme = useUIStore(s => s.theme)
  const light = uiTheme !== 'dark'

  const season = theme?.activeSeason
  const holidayKey = theme?.activeHoliday?.key
  const accent = holidayKey ? HOLIDAY_ACCENT[holidayKey] : undefined

  // См. докстринг файла, пункт 2 (2026-08-28) — открытая вкладка иначе не
  // узнаёт об изменении сезона/праздника в админке без ручной перезагрузки.
  const [isMobile, setIsMobile] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_BREAKPOINT)
    setIsMobile(mq.matches)
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  // См. докстринг, пункт D — не анимируем в фоновой вкладке (батарея).
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const onVis = () => setPaused(document.hidden)
    onVis()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // 29.10.2026: после первого экрана декор приглушается (CSS: `.seasonal-decor[data-below-hero]`), чтобы над
  // карточками товаров не летело ничего заметного. Атрибут ставим напрямую, без состояния React — иначе каждое
  // пересечение порога перерисовывало бы весь слой частиц. Слушатель пассивный, DOM трогаем только на пересечении.
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let below = false
    const apply = () => {
      const next = window.scrollY > window.innerHeight * 0.85
      if (next === below) return
      below = next
      rootRef.current?.toggleAttribute('data-below-hero', next)
    }
    apply()
    window.addEventListener('scroll', apply, { passive: true })
    return () => window.removeEventListener('scroll', apply)
  }, [])

  const built = useMemo(() => {
    if (!season || season === 'all') return null

    const isMemorial = holidayKey === 'memorial_day'
    const baseShape: Shape = season === 'summer' ? 'sparkle' : season === 'winter' ? 'snowflake' : season === 'autumn' ? 'leaf' : 'petal'
    const shape = accent?.shape ?? baseShape
    const variants = SHAPES[shape]

    const cfg = season === 'summer' ? SUMMER_TOTAL : FALLING_TOTAL[season as FallingSeason]
    const mobileMul = isMobile ? MOBILE_COUNT_MUL : 1

    // День Памяти: один слой, мало частиц, без мерцания/свечения — см.
    // докстринг файла, пункт C. Деликатность важнее "побольше".
    if (isMemorial) {
      const count = accent?.countOverride ?? 8
      return {
        layers: [{ key: 'mid' as Layer, blurPx: 0, particles: generateLayerParticles(count, cfg.sizeRange, cfg.durationRange, LAYER_CONFIG.mid, variants.length) }],
        variants,
        animationName: 'seasonal-fall',
        glow: null as [string, string] | null,
        twinkle: [] as TwinklePoint[],
      }
    }

    const total = Math.round((accent?.countOverride ?? cfg.total) * mobileMul)
    const backN = Math.round(total * LAYER_CONFIG.back.share)
    const frontN = Math.round(total * LAYER_CONFIG.front.share)
    const midN = Math.max(0, total - backN - frontN)

    const layers = (['back', 'mid', 'front'] as Layer[]).map(key => ({
      key,
      blurPx: LAYER_CONFIG[key].blurPx,
      particles: generateLayerParticles(
        key === 'back' ? backN : key === 'mid' ? midN : frontN,
        cfg.sizeRange, cfg.durationRange, LAYER_CONFIG[key], variants.length
      ),
    }))

    const glowPair = (holidayKey && HOLIDAY_GLOW[holidayKey]) ?? SEASON_GLOW[season as FallingSeason | 'summer']
    const twinkleCount = isMobile ? 4 : 7 // было 8/14 (29.10.2026)

    return {
      layers,
      variants,
      animationName: season === 'summer' ? 'seasonal-drift' : 'seasonal-fall',
      glow: glowPair,
      twinkle: generateTwinkle(twinkleCount),
    }
  }, [season, holidayKey, accent, isMobile])

  if (!built || built.layers.every(l => l.particles.length === 0)) return null

  const { layers, variants, animationName, glow, twinkle } = built
  const glowStyle = glow
    ? ({
        '--decor-glow-a': rgba(glow[light ? 1 : 0], light ? 0.38 : 0.55),
        '--decor-glow-b': rgba(glow[light ? 0 : 1], light ? 0.3 : 0.46),
      } as React.CSSProperties)
    : undefined

  return (
    <div ref={rootRef} className={`seasonal-decor${glow ? ' has-glow' : ''}${paused ? ' is-paused' : ''}`} style={glowStyle} aria-hidden="true">
      <DecorDefs />
      {twinkle.length > 0 && (
        <div className="seasonal-twinkle-layer">
          {twinkle.map((t, i) => (
            <span
              key={i}
              className="seasonal-twinkle"
              style={
                {
                  left: `${t.left}%`,
                  top: `${t.top}%`,
                  '--tw-size': `${t.size}px`,
                  '--tw-color': rgba(glow![light ? 1 : 0], light ? 0.85 : 0.95),
                  animationDuration: `${t.duration}s`,
                  animationDelay: `${t.delay}s`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      {layers.map(layer => (
        <div key={layer.key} className="seasonal-layer" style={layer.blurPx ? { filter: `blur(${layer.blurPx}px)` } : undefined}>
          {layer.particles.map((p, i) => {
            const ParticleShape = variants[p.variant] ?? variants[0]
            return (
              <div
                key={i}
                className="seasonal-particle"
                style={
                  {
                    left: `${p.left}%`,
                    animation: `${animationName} ${p.duration}s linear infinite`,
                    animationDelay: `${p.delay}s`,
                    '--sway': `${p.sway}px`,
                    '--rot-dir': p.rotateDir,
                    '--particle-opacity': p.opacityTarget,
                  } as React.CSSProperties
                }
              >
                <ParticleShape size={p.size} light={light} />
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
