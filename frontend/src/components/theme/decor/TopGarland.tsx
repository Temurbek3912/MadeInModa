'use client'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { TopKind } from '@/lib/decor/types'
import { anim, asterD, bloomD, circD, f, leafD, mapleD, quad, quadAngle, rng, star, type Pt } from './pieces/util'
import { LanternArt } from './pieces/hayit'

/**
 * Гирлянда по верху первого экрана — НА ВСЮ ШИРИНУ (25.10.2026, по замечанию
 * владельца: «зелёные ветки только по краям — нужно как гирлянды на всю
 * длину»). Это ряд одинаковых звеньев 340×120: в каждом ветвь провисает дугой
 * от узла слева до узла справа, на ней — хвоя/листья/цветы и подвески. Узлы
 * соседних звеньев совпадают, поэтому гирлянда непрерывна на любой ширине.
 * Растительность расставлена детерминированным генератором — рисунок всегда один и тот же.
 */
const W = 340
const H = 124
const P0: Pt = [0, 6]
const P1: Pt = [170, 74]
const P2: Pt = [340, 6]
const at = (t: number): Pt => quad(P0, P1, P2, t)
const ang = (t: number): number => quadAngle(P0, P1, P2, t)

const ROPE = `M${P0[0]} ${P0[1]} Q${P1[0]} ${P1[1]} ${P2[0]} ${P2[1]}`

/** Хвоя: пучки штрихов в обе стороны от ветви. */
function needleLayer(seed: number, step: number, len: [number, number], spread = 1): string {
  const r = rng(seed)
  let d = ''
  for (let t = 0.01; t <= 1; t += step) {
    const [x, y] = at(t)
    const a = ang(t)
    for (const sd of [1, -1]) {
      for (let k = 0; k < 3; k++) {
        const an = ((a + sd * (48 + k * 24 * spread + r() * 14)) * Math.PI) / 180
        const l = len[0] + r() * (len[1] - len[0])
        d += `M${f(x)} ${f(y)}L${f(x + Math.cos(an) * l)} ${f(y + Math.sin(an) * l)}`
      }
    }
  }
  return d
}

/** Листья вдоль ветви: `down` — наклон от касательной к «низу» (градусы). */
function leafLayer(seed: number, step: number, L: [number, number], Wd: [number, number], dev = 70): string {
  const r = rng(seed)
  let d = ''
  for (let t = 0.01; t <= 1; t += step) {
    const [x, y] = at(t)
    const a = ang(t)
    for (const sd of [1, -1]) {
      const an = a + sd * (45 + r() * dev)
      d += leafD(x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, an, L[0] + r() * (L[1] - L[0]), Wd[0] + r() * (Wd[1] - Wd[0]))
    }
  }
  return d
}

/** Точки вдоль ветви со случайным сдвигом — для цветов, плодов, огоньков. */
function pointsAlong(seed: number, n: number, jitter = 7, from = 0.03, to = 0.97): Pt[] {
  const r = rng(seed)
  const out: Pt[] = []
  for (let i = 0; i < n; i++) {
    const t = from + ((to - from) * (i + r() * 0.8)) / n
    const [x, y] = at(t)
    const a = (ang(t) + 90) * (Math.PI / 180)
    const off = (r() - 0.3) * jitter
    out.push([x + Math.cos(a) * off, y + Math.sin(a) * off])
  }
  return out
}

function Rope({ color = '#5A3F2B', w = 3 }: { color?: string; w?: number }) {
  return <path d={ROPE} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" />
}

function Ball({ t, len, color, delay }: { t: number; len: number; color: string; delay: number }) {
  const [x, y] = at(t)
  return (
    <g {...anim('da-swing', delay)}>
      <line x1={x} y1={y + 1} x2={x} y2={y + len} stroke="#C9B27A" strokeWidth="1" />
      <rect x={x - 2} y={y + len - 1} width="4" height="3.4" rx="1" fill="#B8862B" />
      <circle cx={x} cy={y + len + 8} r="8" fill={color} />
      <circle cx={x} cy={y + len + 8} r="8" fill="#000" opacity=".12" />
      <circle cx={x - 1.6} cy={y + len + 6.4} r="6" fill={color} />
      <circle cx={x - 3} cy={y + len + 4.6} r="2" fill="#fff" opacity=".7" />
    </g>
  )
}

function HangStar({ t, len, color, delay }: { t: number; len: number; color: string; delay: number }) {
  const [x, y] = at(t)
  return (
    <g {...anim('da-swing-s', delay)}>
      <line x1={x} y1={y + 1} x2={x} y2={y + len} stroke="#C9B27A" strokeWidth="1" />
      <path d={star(x, y + len + 7, 8.5, 3.8)} fill={color} />
    </g>
  )
}

function Flake({ t, len, delay }: { t: number; len: number; delay: number }) {
  const [x, y] = at(t)
  const cy = y + len + 7
  return (
    <g {...anim('da-swing-s', delay)}>
      <line x1={x} y1={y + 1} x2={x} y2={cy - 7} stroke="#BBD4E8" strokeWidth="1" />
      <g stroke="#F4F8FC" strokeWidth="1.8" strokeLinecap="round">
        <path d={`M${x} ${cy - 7}V${cy + 7}M${x - 6} ${cy - 3.5}L${x + 6} ${cy + 3.5}M${x + 6} ${cy - 3.5}L${x - 6} ${cy + 3.5}`} />
      </g>
      <circle cx={x} cy={cy} r="1.8" fill="#fff" />
    </g>
  )
}

function Bow({ color = '#D2403F', x = 0, y = 8, s = 1 }: { color?: string; x?: number; y?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 Q-24 -16 -22 4 Q-20 16 0 4 Z" fill={color} />
      <path d="M0 0 Q24 -16 22 4 Q20 16 0 4 Z" fill={color} />
      <path d="M0 0 Q24 -16 22 4 Q20 16 0 4 Z" fill="#000" opacity=".15" />
      <path d="M-3 4 L-12 28 L-5 25 L-1 31 L2 6 Z" fill={color} />
      <path d="M3 4 L11 27 L5 24 L2 30 L0 6 Z" fill={color} />
      <path d="M3 4 L11 27 L5 24 L2 30 L0 6 Z" fill="#000" opacity=".18" />
      <circle cx="0" cy="3" r="5" fill={color} />
      <circle cx="-1.4" cy="1.6" r="2" fill="#fff" opacity=".35" />
    </g>
  )
}

function Lights({ seed, colors, n = 9 }: { seed: number; colors: string[]; n?: number }) {
  return (
    <g>
      {pointsAlong(seed, n, 9).map(([x, y], i) => (
        <g key={i} {...anim(i % 2 ? 'da-twinkle' : 'da-twinkle-s', -i * 0.37)}>
          <circle cx={x} cy={y + 2} r="5" fill={colors[i % colors.length]} opacity=".28" />
          <circle cx={x} cy={y + 2} r="2.5" fill={colors[i % colors.length]} />
        </g>
      ))}
    </g>
  )
}

/* ─────────────────────────── звенья ─────────────────────────── */

function Fir(): ReactElement {
  return (
    <>
      <Rope />
      <path d={needleLayer(11, 0.032, [18, 31])} stroke="#18523B" strokeWidth="3.6" strokeLinecap="round" />
      <path d={needleLayer(23, 0.036, [14, 25])} stroke="#237A52" strokeWidth="3" strokeLinecap="round" />
      <path d={needleLayer(37, 0.042, [9, 17], 0.7)} stroke="#2F9467" strokeWidth="2.6" strokeLinecap="round" />
      <Lights seed={5} colors={['#FFE08A', '#FF9E9E', '#A8E0FF']} />
      <Ball t={0.24} len={22} color="#E04B4B" delay={-0.4} />
      <Ball t={0.5} len={34} color="#F2C14E" delay={-1.7} />
      <Ball t={0.76} len={24} color="#4C8DE0" delay={-2.6} />
      <HangStar t={0.37} len={14} color="#FFD76B" delay={-1} />
      <HangStar t={0.64} len={16} color="#FFD76B" delay={-2.2} />
      <Bow x={0} y={7} />
    </>
  )
}

function Frost(): ReactElement {
  return (
    <>
      <Rope color="#4C5F6B" />
      <path d={needleLayer(12, 0.032, [17, 29])} stroke="#2D5E73" strokeWidth="3.6" strokeLinecap="round" />
      <path d={needleLayer(24, 0.036, [13, 23])} stroke="#4A87A0" strokeWidth="3" strokeLinecap="round" />
      <path d={needleLayer(38, 0.042, [8, 15], 0.7)} stroke="#74B0C4" strokeWidth="2.6" strokeLinecap="round" />
      <path d={needleLayer(52, 0.042, [4, 9], 0.55)} stroke="#F4F8FC" strokeWidth="6" strokeLinecap="round" />
      {pointsAlong(9, 9, 8).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y + 4} r="3" fill={i % 2 ? '#BFDDF2' : '#8FC0E3'} />
      ))}
      <Flake t={0.25} len={16} delay={-0.6} />
      <Flake t={0.5} len={30} delay={-1.9} />
      <Flake t={0.75} len={20} delay={-2.8} />
      <Bow x={0} y={7} color="#3F7DBA" s={0.9} />
    </>
  )
}

function Blossom(): ReactElement {
  const pts = pointsAlong(31, 22, 10)
  const cols = ['#F7B9CB', '#FFFFFF', '#F2A0B8', '#FDE1EA']
  return (
    <>
      <Rope color="#6B4A3A" w={3.4} />
      <path d={leafLayer(3, 0.05, [9, 15], [3, 4.6])} fill="#6DAE4F" />
      <path d={leafLayer(4, 0.07, [7, 11], [2.4, 3.4])} fill="#8FCB6B" />
      {cols.map((c, ci) => (
        <path key={ci} d={pts.filter((_, i) => i % 4 === ci).map(([x, y], i) => bloomD(x, y + 3, 6 + ((i + ci) % 3) * 1.4)).join('')} fill={c} />
      ))}
      <path d={pts.map(([x, y]) => circD(x, y + 3, 1.6)).join('')} fill="#FFD76B" />
      <g {...anim('da-swing-s', -0.8)}>
        <path d={bloomD(at(0.3)[0], at(0.3)[1] + 20, 7)} fill="#F7B9CB" />
        <line x1={at(0.3)[0]} y1={at(0.3)[1] + 1} x2={at(0.3)[0]} y2={at(0.3)[1] + 15} stroke="#7FBF63" strokeWidth="1.2" />
      </g>
      <g {...anim('da-swing-s', -2)}>
        <path d={bloomD(at(0.7)[0], at(0.7)[1] + 24, 8)} fill="#FFFFFF" />
        <line x1={at(0.7)[0]} y1={at(0.7)[1] + 1} x2={at(0.7)[0]} y2={at(0.7)[1] + 18} stroke="#7FBF63" strokeWidth="1.2" />
      </g>
      <path d={bloomD(0, 8, 11)} fill="#F2A0B8" />
      <circle cx="0" cy="8" r="2.6" fill="#FFD76B" />
    </>
  )
}

function Apricot(): ReactElement {
  const fruit = [0.2, 0.36, 0.52, 0.68, 0.84]
  return (
    <>
      <Rope color="#6B4A3A" w={3.4} />
      <path d={leafLayer(6, 0.045, [11, 18], [4, 6])} fill="#5E9A42" />
      <path d={leafLayer(7, 0.06, [8, 13], [3, 4.4])} fill="#7DB85A" />
      {pointsAlong(41, 10, 8).map(([x, y], i) => (
        <path key={i} d={bloomD(x, y + 3, 5.4)} fill={i % 2 ? '#FFFFFF' : '#FBD9E0'} />
      ))}
      {fruit.map((t, i) => {
        const [x, y] = at(t)
        const L = 10 + (i % 3) * 7
        return (
          <g key={i} {...anim('da-swing-s', -i * 0.9)}>
            <line x1={x} y1={y + 1} x2={x} y2={y + L} stroke="#6B7A3A" strokeWidth="1.4" />
            <circle cx={x} cy={y + L + 8} r="8.6" fill="#F28C28" />
            <circle cx={x} cy={y + L + 8} r="8.6" fill="#C85A12" opacity=".35" />
            <circle cx={x - 1.4} cy={y + L + 6.6} r="7" fill="#F9A94B" />
            <circle cx={x - 3} cy={y + L + 4.4} r="2.4" fill="#fff" opacity=".5" />
            <path d={`M${x} ${y + L} Q${x + 7} ${y + L - 3} ${x + 9} ${y + L + 2} Q${x + 3} ${y + L + 3} ${x} ${y + L}Z`} fill="#6FA64A" />
          </g>
        )
      })}
      <circle cx="0" cy="9" r="8" fill="#F28C28" />
      <circle cx="-1.4" cy="7.6" r="6.4" fill="#F9A94B" />
      <circle cx="9" cy="15" r="7" fill="#EF7E1F" />
    </>
  )
}

const MAPLE_COLS = ['#D9822B', '#B5452A', '#E8B23E', '#9A3A22', '#C9962E']
function Maple(): ReactElement {
  const r = rng(77)
  const pts = pointsAlong(61, 26, 12)
  return (
    <>
      <Rope color="#5A3F2B" w={3} />
      <path d={leafLayer(8, 0.05, [10, 16], [4, 5.6], 80)} fill="#8E7A2E" />
      {MAPLE_COLS.map((c, ci) => (
        <path key={ci} d={pts.filter((_, i) => i % 5 === ci).map(([x, y]) => mapleD(x, y + 4, 0.55 + r() * 0.5, r() * 360)).join('')} fill={c} />
      ))}
      {[0.22, 0.5, 0.78].map((t, i) => {
        const [x, y] = at(t)
        const L = [16, 30, 20][i]
        return (
          <g key={i} {...anim('da-swing', -i * 1.1)}>
            <line x1={x} y1={y + 1} x2={x} y2={y + L} stroke="#8A6F3F" strokeWidth="1.2" />
            <path d={mapleD(x, y + L + 10, 1.05, 0)} fill={MAPLE_COLS[(i * 2) % 5]} />
          </g>
        )
      })}
      <g {...anim('da-swing-s', -0.5)}>
        <line x1={at(0.36)[0]} y1={at(0.36)[1] + 1} x2={at(0.36)[0]} y2={at(0.36)[1] + 14} stroke="#8A6F3F" strokeWidth="1.2" />
        <path d={`M${at(0.36)[0] - 4.4} ${at(0.36)[1] + 14} h8.8 q0 9 -4.4 11 q-4.4 -2 -4.4 -11Z`} fill="#A9693A" />
        <rect x={at(0.36)[0] - 5} y={at(0.36)[1] + 12} width="10" height="3.6" rx="1.8" fill="#7A4A26" />
      </g>
      <path d={mapleD(0, 10, 1.3, -10)} fill="#C9962E" />
      <path d={mapleD(11, 14, 1.0, 18)} fill="#B5452A" />
    </>
  )
}

function Puff({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g>
      <path d={circD(x, y, 3.6 * s) + circD(x - 4 * s, y + 2 * s, 3 * s) + circD(x + 4 * s, y + 2 * s, 3 * s) + circD(x - 1.6 * s, y + 5 * s, 3 * s) + circD(x + 2.2 * s, y + 5.4 * s, 2.8 * s)} fill="#FFD43B" />
      <path d={circD(x - 1 * s, y - 0.6 * s, 1.8 * s) + circD(x + 3 * s, y + 2.4 * s, 1.5 * s)} fill="#FFE680" />
    </g>
  )
}

function Mimosa(): ReactElement {
  const pts = pointsAlong(81, 20, 12)
  return (
    <>
      <Rope color="#6B7A3A" w={2.6} />
      <path d={needleLayer(14, 0.036, [12, 22], 1.1)} stroke="#6FA65A" strokeWidth="1.8" strokeLinecap="round" />
      <path d={needleLayer(15, 0.05, [8, 15], 0.9)} stroke="#9CCB82" strokeWidth="1.6" strokeLinecap="round" />
      {pts.map(([x, y], i) => (
        <Puff key={i} x={x} y={y + 3} s={0.7 + (i % 3) * 0.22} />
      ))}
      {[0.28, 0.72].map((t, i) => {
        const [x, y] = at(t)
        return (
          <g key={i} {...anim('da-swing-s', -i * 1.4)}>
            <line x1={x} y1={y + 1} x2={x} y2={y + 14} stroke="#E88FAA" strokeWidth="1.2" />
            <path d={`M${x} ${y + 26} C${x - 11} ${y + 18} ${x - 8} ${y + 11} ${x - 4} ${y + 12} C${x - 1.5} ${y + 12.5} ${x} ${y + 15} ${x} ${y + 16} C${x} ${y + 15} ${x + 1.5} ${y + 12.5} ${x + 4} ${y + 12} C${x + 8} ${y + 11} ${x + 11} ${y + 18} ${x} ${y + 26}Z`} fill="#EF6A8F" />
          </g>
        )
      })}
      <Bow x={0} y={7} color="#EF6A8F" s={0.95} />
    </>
  )
}

function tulipD(x: number, y: number, s: number): string {
  return `M${f(x - 6 * s)} ${f(y)} Q${f(x - 7 * s)} ${f(y + 12 * s)} ${f(x)} ${f(y + 15 * s)} Q${f(x + 7 * s)} ${f(y + 12 * s)} ${f(x + 6 * s)} ${f(y)} L${f(x + 3 * s)} ${f(y + 4 * s)} L${f(x)} ${f(y - 3 * s)} L${f(x - 3 * s)} ${f(y + 4 * s)} Z`
}

function Tulip(): ReactElement {
  const pts = pointsAlong(91, 11, 8)
  return (
    <>
      <Rope color="#3F7A34" w={2.6} />
      <path d={leafLayer(16, 0.04, [20, 32], [3, 4.4], 55)} fill="#4F9A3E" />
      <path d={leafLayer(17, 0.06, [14, 22], [2.4, 3.4], 55)} fill="#74B955" />
      {pts.map(([x, y], i) => (
        <g key={i} transform={`translate(${f(x)} ${f(y + 4)})`}>
          <g transform="rotate(180)"><path d={tulipD(0, -4, 1.1)} fill={i % 3 === 0 ? '#E8B93F' : '#D64545'} /></g>
        </g>
      ))}
      <circle cx="0" cy="9" r="11" fill="#D64545" />
      <circle cx="0" cy="9" r="7.4" fill="#F2B632" />
      <circle cx="0" cy="9" r="3.6" fill="#2C8F7A" />
    </>
  )
}

function Poppy(): ReactElement {
  const pts = pointsAlong(101, 7, 6, 0.08, 0.94)
  return (
    <>
      <Rope color="#3C4A33" w={2.4} />
      <path d={leafLayer(18, 0.05, [9, 15], [3, 4.4], 65)} fill="#4C6B3F" />
      <path d={leafLayer(19, 0.08, [7, 11], [2.2, 3], 65)} fill="#6B8A58" />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <path d={bloomD(x, y + 4, 8.4)} fill={i % 2 ? '#B8302B' : '#C84A3E'} />
          <circle cx={x} cy={y + 4} r="2.4" fill="#2B2118" />
        </g>
      ))}
      <path d="M0 8 Q-16 -2 -14 12 Q-10 18 0 11Z M0 8 Q16 -2 14 12 Q10 18 0 11Z" fill="#2B2B2F" />
      <circle cx="0" cy="10" r="3.4" fill="#2B2B2F" />
    </>
  )
}

function Lantern({ t, len, c, delay, s = 1 }: { t: number; len: number; c: string; delay: number; s?: number }) {
  const [x, y] = at(t)
  return (
    <g {...anim('da-swing', delay)}>
      <line x1={x} y1={y + 1} x2={x} y2={y + len} stroke="#C9A24A" strokeWidth="1.2" />
      <g transform={`translate(${f(x)} ${f(y + len)}) scale(${s})`}>
        <LanternArt c={c} />
      </g>
    </g>
  )
}

function Lanterns({ day }: { day?: boolean }): ReactElement {
  const cols = day ? ['#2E8C5A', '#E0A82E', '#F4EBD6'] : ['#1E8F96', '#E0A82E', '#C2384B']
  return (
    <>
      <Rope color="#C9A24A" w={2} />
      <Lantern t={0.2} len={12} c={cols[0]} delay={-0.5} s={0.9} />
      <Lantern t={0.5} len={30} c={cols[1]} delay={-1.8} />
      <Lantern t={0.8} len={16} c={cols[2]} delay={-2.7} s={0.95} />
      {[0.1, 0.35, 0.65, 0.92].map((t, i) => {
        const [x, y] = at(t)
        return <path key={i} d={star(x, y + 16 + (i % 2) * 8, 5, 2.2, 5)} fill="#F2C95C" {...anim('da-twinkle', -i * 0.6)} />
      })}
      <path d="M0 6 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0Z" fill="#E0A82E" />
      <path d="M2.4 1.4 A5 5 0 1 0 2.4 12 A4 4 0 1 1 2.4 1.4Z" fill={day ? '#2E8C5A' : '#1B4655'} />
    </>
  )
}

function FlagSwag(): ReactElement {
  const flagColors = ['#0099B5', '#FFFFFF', '#1EB53A']
  const sag = (dy: number): string => `M0 ${6 + dy} Q170 ${74 + dy} 340 ${6 + dy}`
  return (
    <>
      <path d={sag(0)} stroke="#0099B5" strokeWidth="4.2" fill="none" strokeLinecap="round" />
      <path d={sag(4.2)} stroke="#FFFFFF" strokeWidth="4.2" fill="none" />
      <path d={sag(4.2)} stroke="#B9C6D0" strokeWidth=".7" fill="none" opacity=".6" />
      <path d={sag(8.4)} stroke="#1EB53A" strokeWidth="4.2" fill="none" strokeLinecap="round" />
      <path d={sag(2.1)} stroke="#CE1126" strokeWidth=".9" fill="none" />
      <path d={sag(6.3)} stroke="#CE1126" strokeWidth=".9" fill="none" />
      {[0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86].map((t, i) => {
        const [x, y] = at(t)
        const c = flagColors[i % 3]
        return (
          <g key={i} {...anim('da-swing-s', -i * 0.45)}>
            <path d={`M${f(x - 8)} ${f(y + 8)} L${f(x + 8)} ${f(y + 8)} L${f(x)} ${f(y + 28)} Z`} fill={c} />
            <path d={`M${f(x - 8)} ${f(y + 8)} L${f(x)} ${f(y + 8)} L${f(x)} ${f(y + 28)} Z`} fill="#fff" opacity=".16" />
            {c === '#FFFFFF' && <path d={`M${f(x - 8)} ${f(y + 8)} L${f(x + 8)} ${f(y + 8)} L${f(x)} ${f(y + 28)} Z`} fill="none" stroke="#B9C6D0" strokeWidth=".8" />}
          </g>
        )
      })}
      <circle cx="0" cy="12" r="11" fill="#0099B5" />
      <path d="M2 6.4 A6 6 0 1 0 2 17.6 A4.8 4.8 0 1 1 2 6.4Z" fill="#fff" />
      <path d={star(6.6, 8.6, 2.6, 1.1)} fill="#fff" />
    </>
  )
}

function Laurel(): ReactElement {
  return (
    <>
      <Rope color="#5A6B3A" w={2.4} />
      <path d={leafLayer(21, 0.04, [14, 21], [4.2, 5.8], 40)} fill="#4F7A3A" />
      <path d={leafLayer(22, 0.055, [11, 16], [3.4, 4.6], 40)} fill="#7BA55A" />
      <path d={leafLayer(23, 0.08, [8, 12], [2.6, 3.6], 40)} fill="#B7CF86" opacity=".9" />
      {[0.25, 0.5, 0.75].map((t, i) => {
        const [x, y] = at(t)
        return (
          <g key={i} {...anim('da-swing-s', -i * 1.2)}>
            <line x1={x} y1={y + 1} x2={x} y2={y + 12 + i * 3} stroke="#C9A24A" strokeWidth="1.2" />
            <path d={star(x, y + 20 + i * 3, 8.5, 3.8)} fill="#F2C95C" />
          </g>
        )
      })}
      <Bow x={0} y={7} color="#1F3A5F" s={0.95} />
      <circle cx="0" cy="9" r="3.4" fill="#F2C95C" />
    </>
  )
}

function Asters(): ReactElement {
  const pts = pointsAlong(111, 16, 10)
  const cols = ['#9C5FB8', '#E58AAA', '#FFFFFF', '#7B5FD0']
  return (
    <>
      <Rope color="#5A3F2B" w={2.8} />
      <path d={leafLayer(24, 0.05, [11, 17], [3.6, 5], 75)} fill="#7C8A3A" />
      <path d={leafLayer(25, 0.07, [8, 12], [2.6, 3.6], 75)} fill="#B5452A" opacity=".85" />
      {cols.map((c, ci) => (
        <path key={ci} d={pts.filter((_, i) => i % 4 === ci).map(([x, y]) => asterD(x, y + 4, 8)).join('')} fill={c} />
      ))}
      <path d={pts.map(([x, y]) => circD(x, y + 4, 2)).join('')} fill="#F2C95C" />
      <Bow x={0} y={7} color="#8E2F4B" s={0.95} />
    </>
  )
}

function Party(): ReactElement {
  const cols = ['#FF5C8A', '#FFC93C', '#3FB6A8', '#6C8CFF', '#FF8A5B']
  return (
    <>
      {[0, 3.4, 6.8].map((dy, i) => (
        <path key={i} d={`M0 ${6 + dy} Q170 ${74 + dy} 340 ${6 + dy}`} stroke={cols[i]} strokeWidth="3.2" fill="none" strokeLinecap="round" />
      ))}
      {[0.14, 0.27, 0.4, 0.53, 0.66, 0.79, 0.92].map((t, i) => {
        const [x, y] = at(t)
        return (
          <g key={i} {...anim('da-swing-s', -i * 0.5)}>
            <path d={`M${f(x - 8)} ${f(y + 8)} L${f(x + 8)} ${f(y + 8)} L${f(x)} ${f(y + 26)} Z`} fill={cols[i % 5]} />
            <path d={`M${f(x - 8)} ${f(y + 8)} L${f(x)} ${f(y + 8)} L${f(x)} ${f(y + 26)} Z`} fill="#fff" opacity=".2" />
          </g>
        )
      })}
      {[0.2, 0.46, 0.72, 0.88].map((t, i) => {
        const [x, y] = at(t)
        return <path key={i} d={star(x + (i % 2 ? 8 : -8), y + 30 + (i % 3) * 6, 5, 2.2)} fill={cols[(i + 2) % 5]} {...anim('da-twinkle', -i * 0.5)} />
      })}
      <circle cx="0" cy="12" r="10" fill="#FF5C8A" />
      <circle cx="-3" cy="9" r="3" fill="#fff" opacity=".4" />
    </>
  )
}

const ART: Record<TopKind, () => ReactElement> = {
  fir: Fir,
  frost: Frost,
  blossom: Blossom,
  apricot: Apricot,
  maple: Maple,
  mimosa: Mimosa,
  tulip: Tulip,
  poppy: Poppy,
  lanternsNight: () => <Lanterns />,
  lanternsDay: () => <Lanterns day />,
  flagSwag: FlagSwag,
  laurel: Laurel,
  asters: Asters,
  party: Party,
}

export function TopGarland({ kind }: { kind: TopKind }) {
  const Art = ART[kind]
  // Звенья стали мельче (множитель --ds в globals.css), а ширина экрана прежняя — поэтому число
  // звеньев считаем по факту: ширина полосы / ширина звена + 1 запасное. На телефоне звеньев
  // меньше, чем раньше (меньше анимаций), на широком мониторе — столько, чтобы хватило.
  const rowRef = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(8)
  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const box = row.parentElement
    const update = () => {
      const link = row.firstElementChild as SVGElement | null
      const lw = link?.getBoundingClientRect().width || 0
      const w = box?.getBoundingClientRect().width || 0
      if (lw > 0 && w > 0) setCount(Math.min(30, Math.ceil(w / lw) + 1))
    }
    update()
    if (typeof ResizeObserver === 'undefined' || !box) return
    const ro = new ResizeObserver(update)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])
  return (
    <div className="da-top" aria-hidden="true">
      <div className="da-top-row" ref={rowRef}>
        {Array.from({ length: count }, (_, i) => (
          <svg key={i} viewBox={`0 0 ${W} ${H}`}>
            <Art />
          </svg>
        ))}
      </div>
    </div>
  )
}
