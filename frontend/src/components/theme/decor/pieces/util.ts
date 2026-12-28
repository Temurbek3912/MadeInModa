import type { CSSProperties } from 'react'

/** Свойства рисунка из `Placement.props`: цвета, вариант, включённость огоньков. */
export interface PieceProps {
  lights?: boolean
  hat?: string
  scarf?: string
  body?: string
  ribbon?: string
  c1?: string
  c2?: string
  c3?: string
  variant?: string
  c?: string
  wall?: string
  dome?: string
  domeDark?: string
  glow?: string
  tile?: string
  tile2?: string
  [key: string]: string | boolean | undefined
}

/** Детерминированный генератор: рисунки не должны «прыгать» между рендерами и гидрацией. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Pt = [number, number]

/** Точка на квадратичной кривой Безье. */
export function quad(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
  const u = 1 - t
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]
}

/** Угол касательной к кривой в точке t, градусы. */
export function quadAngle(p0: Pt, p1: Pt, p2: Pt, t: number): number {
  const u = 1 - t
  const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0])
  const dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1])
  return (Math.atan2(dy, dx) * 180) / Math.PI
}

export const f = (n: number): string => (Math.round(n * 10) / 10).toString()

/** Свойства <g> для анимируемой группы внутри SVG. */
export function anim(cls: string, delay = 0, extra?: CSSProperties): { className: string; style: CSSProperties } {
  return { className: `da-g ${cls}`, style: { animationDelay: `${delay}s`, ...extra } }
}

export const C = {
  snow: '#F4F8FC',
  snowShade: '#D3E2F0',
  snowDeep: '#B5CBE0',
  ink: '#0A0A0A',
  wood: '#6A4631',
  woodLight: '#8C6446',
  gold: '#E8B93F',
  goldDeep: '#B8862B',
  red: '#C73A3A',
  redDeep: '#9C2A30',
}

/** Путь пятиконечной (или n-конечной) звезды. */
export function star(cx: number, cy: number, R: number, r: number, n = 5, rot = -90): string {
  const pts: string[] = []
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 === 0 ? R : r
    const a = ((rot + (i * 180) / n) * Math.PI) / 180
    pts.push(`${f(cx + rad * Math.cos(a))} ${f(cy + rad * Math.sin(a))}`)
  }
  return `M${pts.join(' L')} Z`
}

/**
 * Ярус ели: треугольник с зубчатым подолом (как лапы хвои).
 * apex — вершина, halfW — полуширина основания, baseY — линия подола, spikes — число «лап».
 */
export function tierPath(cx: number, apexY: number, halfW: number, baseY: number, spikes: number, depth = 7): string {
  const left = cx - halfW
  const right = cx + halfW
  const step = (right - left) / spikes
  let d = `M${f(cx)} ${f(apexY)} L${f(right)} ${f(baseY)}`
  for (let i = 0; i < spikes; i++) {
    const x1 = right - step * (i + 0.5)
    const x2 = right - step * (i + 1)
    d += ` Q${f(x1 + step * 0.18)} ${f(baseY + depth)} ${f(x1)} ${f(baseY + depth * 0.55)} Q${f(x1 - step * 0.2)} ${f(baseY + depth * 1.05)} ${f(x2)} ${f(baseY)}`
  }
  return d + ' Z'
}

/** Снежная шапка яруса: уменьшенная копия вершины с волнистым нижним краем. */
export function snowCap(cx: number, apexY: number, halfW: number, baseY: number, frac = 0.34): string {
  const h = (baseY - apexY) * frac
  const w = halfW * frac
  const y = apexY + h
  return `M${f(cx)} ${f(apexY)} L${f(cx + w)} ${f(y)} Q${f(cx + w * 0.6)} ${f(y - 3)} ${f(cx + w * 0.3)} ${f(y + 2.5)} Q${f(cx)} ${f(y - 2)} ${f(cx - w * 0.3)} ${f(y + 2.5)} Q${f(cx - w * 0.6)} ${f(y - 3)} ${f(cx - w)} ${f(y)} Z`
}

/** Лист: от основания (x,y) под углом `a` (градусы), длина L, полуширина Wd. */
export function leafD(x: number, y: number, a: number, L: number, Wd: number): string {
  const r = (a * Math.PI) / 180
  const c = Math.cos(r), sn = Math.sin(r)
  const tx = x + c * L, ty = y + sn * L
  const mx = x + c * L * 0.5, my = y + sn * L * 0.5
  const nx = -sn * Wd, ny = c * Wd
  return `M${f(x)} ${f(y)}Q${f(mx + nx)} ${f(my + ny)} ${f(tx)} ${f(ty)}Q${f(mx - nx)} ${f(my - ny)} ${f(x)} ${f(y)}Z`
}

export const circD = (x: number, y: number, r: number): string =>
  `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`

/** Цветок из пяти круглых лепестков. */
export function bloomD(x: number, y: number, r: number): string {
  let d = ''
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 - 90) * (Math.PI / 180)
    d += circD(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.46)
  }
  return d
}

/** Астра / ромашка: 12 узких лепестков. */
export function asterD(x: number, y: number, r: number, n = 12): string {
  let d = ''
  for (let i = 0; i < n; i++) d += leafD(x, y, (i * 360) / n, r, r * 0.28)
  return d
}

/** Пятилопастный (кленовый) лист. */
export function mapleD(x: number, y: number, s: number, rot: number): string {
  const pts: Array<[number, number]> = [
    [0, -10], [2, -6], [6, -8], [5, -3], [10, -2], [6, 1], [8, 5], [3, 4], [1, 10], [-1, 10], [-3, 4], [-8, 5], [-6, 1], [-10, -2], [-5, -3], [-6, -8], [-2, -6],
  ]
  const c = Math.cos((rot * Math.PI) / 180), sn = Math.sin((rot * Math.PI) / 180)
  return 'M' + pts.map(([px, py]) => `${f(x + (px * c - py * sn) * s)} ${f(y + (px * sn + py * c) * s)}`).join('L') + 'Z'
}

/** Точки вдоль квадратичной кривой с небольшим боковым разбросом. */
export function along(p0: Pt, p1: Pt, p2: Pt, n: number, seed: number, jitter = 6): Array<[number, number, number]> {
  const r = rng(seed)
  const out: Array<[number, number, number]> = []
  for (let i = 0; i < n; i++) {
    const t = (i + 0.2 + r() * 0.6) / n
    const [x, y] = quad(p0, p1, p2, t)
    const a = quadAngle(p0, p1, p2, t)
    const nrm = ((a + 90) * Math.PI) / 180
    const off = (r() - 0.5) * jitter
    out.push([x + Math.cos(nrm) * off, y + Math.sin(nrm) * off, a])
  }
  return out
}
