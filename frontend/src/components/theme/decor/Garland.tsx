import type { GarlandKind } from '@/lib/decor/types'
import { anim } from './pieces/util'

/**
 * Гирлянда по нижнему краю шапки. Звено 120×14: нить провисает от y=1 до y≈5,
 * подвески свисают ещё на ~7. Одинаковые звенья идут подряд — нить непрерывна.
 * Варианты цвета/формы сменяются по индексу звена, чтобы ряд не выглядел штампом.
 */
const W = 120
const H = 14
const WIRE = 'M0 1 Q60 8.5 120 1'
/** Точки на нити при t = .2 / .5 / .8 (квадратичная кривая выше). */
const PTS: Array<[number, number]> = [[24, 3.4], [60, 4.75], [96, 3.4]]

type UnitProps = { i: number }
const pick = <T,>(arr: T[], n: number): T => arr[n % arr.length]

function Wire({ color = '#6B7A73' }: { color?: string }) {
  return <path d={WIRE} fill="none" stroke={color} strokeWidth="1.1" />
}

const BULB = ['#FF6B5E', '#FFC857', '#59C9A5', '#6EA8FF']
function Lights({ i }: UnitProps) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <Wire />
      {PTS.map(([x, y], k) => {
        const c = pick(BULB, i * 3 + k)
        return (
          <g key={k} {...anim(k % 2 ? 'da-twinkle' : 'da-twinkle-s', -((i * 3 + k) % 7) * 0.4)}>
            <circle cx={x} cy={y + 5} r="5.4" fill={c} opacity=".26" />
            <rect x={x - 1.5} y={y - 0.2} width="3" height="2.4" rx=".7" fill="#6B7A73" />
            <path d={`M${x} ${y + 2} Q${x + 3.6} ${y + 5.2} ${x} ${y + 8.2} Q${x - 3.6} ${y + 5.2} ${x} ${y + 2} Z`} fill={c} />
            <ellipse cx={x - 0.9} cy={y + 4.6} rx=".8" ry="1.5" fill="#fff" opacity=".65" />
          </g>
        )
      })}
    </svg>
  )
}

function Icicles({ i }: UnitProps) {
  const sets = [[7, 11, 6], [10, 5, 9], [6, 9, 12]]
  const lens = sets[i % 3]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <path d={`M0 0 L${W} 0 L${W} 2.2 Q${W * 0.75} 4.4 ${W * 0.5} 2.2 Q${W * 0.25} 4.4 0 2.2 Z`} fill="#E6F2FB" />
      {[20, 60, 100].map((x, k) => (
        <g key={k}>
          <path d={`M${x - 3.6} 2 L${x + 3.6} 2 L${x + 0.3} ${2 + lens[k]} Z`} fill="#A9D0EC" />
          <path d={`M${x - 3.6} 2 L${x - 0.6} 2 L${x + 0.3} ${2 + lens[k]} Z`} fill="#F3FAFF" opacity=".85" />
        </g>
      ))}
    </svg>
  )
}

/** Вымпелы на нити: `colors` — по кругу, `shape` — треугольник или сердце. */
function flagsUnit(colors: string[], shape: 'tri' | 'heart' | 'leaf' | 'blossom', extra?: (i: number) => React.ReactElement | null) {
  return function Flags({ i }: UnitProps) {
    return (
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <Wire color="#7C7468" />
        {PTS.map(([x, y], k) => {
          const c = pick(colors, i * 3 + k)
          const sway = (i + k) % 2 ? -4 : 4
          return (
            <g key={k} {...anim('da-swing-s', -((i * 3 + k) % 5) * 0.55)}>
              {shape === 'tri' && (
                <>
                  <path d={`M${x - 5.2} ${y - 0.4} L${x + 5.2} ${y - 0.4} L${x} ${y + 9.2} Z`} fill={c} />
                  <path d={`M${x - 5.2} ${y - 0.4} L${x} ${y - 0.4} L${x} ${y + 9.2} Z`} fill="#fff" opacity=".18" />
                </>
              )}
              {shape === 'heart' && (
                <path
                  d={`M${x} ${y + 9.6} C${x - 8} ${y + 4} ${x - 6.2} ${y - 1.4} ${x - 3} ${y - 0.4} C${x - 1.4} ${y} ${x} ${y + 1.4} ${x} ${y + 2.4} C${x} ${y + 1.4} ${x + 1.4} ${y} ${x + 3} ${y - 0.4} C${x + 6.2} ${y - 1.4} ${x + 8} ${y + 4} ${x} ${y + 9.6} Z`}
                  fill={c}
                />
              )}
              {shape === 'leaf' && (
                <>
                  <path d={`M${x} ${y} Q${x + 7} ${y + 3} ${x + sway * 0.4} ${y + 9.6} Q${x - 7} ${y + 4} ${x} ${y} Z`} fill={c} />
                  <path d={`M${x} ${y + 0.6} Q${x + 0.6} ${y + 5} ${x + sway * 0.3} ${y + 8.6}`} stroke="#fff" strokeWidth=".6" opacity=".45" fill="none" />
                </>
              )}
              {shape === 'blossom' && (
                <g>
                  {[0, 72, 144, 216, 288].map(a => (
                    <ellipse key={a} cx={x} cy={y + 3.2} rx="1.9" ry="3.1" fill={c} transform={`rotate(${a} ${x} ${y + 5.6})`} />
                  ))}
                  <circle cx={x} cy={y + 5.6} r="1.5" fill="#FFD76B" />
                </g>
              )}
            </g>
          )
        })}
        {extra?.(i)}
      </svg>
    )
  }
}

const Petals = flagsUnit(['#F7B9CB', '#FFFFFF', '#F2A0B8', '#FDE1EA'], 'blossom')
const Bunting = flagsUnit(['#FFC93C', '#FF8A5B', '#3FB6A8', '#FFFFFF'], 'tri')
const Leaves = flagsUnit(['#D9822B', '#B5452A', '#E8B23E', '#7A8F3A'], 'leaf')
const Hearts = flagsUnit(['#EF6A8F', '#F7B6C8', '#E23B5A', '#FFD8E2'], 'heart')
const Atlas = flagsUnit(['#D64545', '#F2B632', '#2C8F7A', '#3B5BA9'], 'tri')
const Flags = flagsUnit(['#0099B5', '#FFFFFF', '#1EB53A', '#0099B5'], 'tri')
const Pennants = flagsUnit(['#8E2F4B', '#E0A82E', '#2E8C86', '#F1E3C6'], 'tri')
const Party = flagsUnit(['#FF5C8A', '#FFC93C', '#3FB6A8', '#6C8CFF', '#FF8A5B'], 'tri')
const Sunny = flagsUnit(['#FF6B5E', '#FFC93C', '#3FB6A8', '#4C8DE0'], 'tri')
const School = flagsUnit(['#2F5D50', '#F1E8D0', '#E0A82E', '#8E2F4B'], 'tri')
const Civic = flagsUnit(['#1F3A5F', '#F4F1E6', '#C9962E', '#3F7DBA'], 'tri')

function Crescents({ i }: UnitProps) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <Wire color="#C9A24A" />
      {PTS.map(([x, y], k) => {
        const star = (i * 3 + k) % 2 === 1
        return (
          <g key={k} {...anim('da-swing-s', -((i * 3 + k) % 6) * 0.5)}>
            <line x1={x} y1={y} x2={x} y2={y + 2.6} stroke="#C9A24A" strokeWidth=".7" />
            {star ? (
              <path d={`M${x} ${y + 2.4} l1.6 3.3 3.6.4 -2.7 2.4 .8 3.5 -3.3 -1.9 -3.3 1.9 .8 -3.5 -2.7 -2.4 3.6 -.4 z`} fill="#F2C95C" />
            ) : (
              <path d={`M${x + 2.6} ${y + 3.2} A4.6 4.6 0 1 0 ${x + 2.6} ${y + 11.2} A3.6 3.6 0 1 1 ${x + 2.6} ${y + 3.2} Z`} fill="#F2C95C" />
            )}
          </g>
        )
      })}
    </svg>
  )
}

const UNITS: Record<GarlandKind, (p: UnitProps) => React.ReactElement> = {
  lights: Lights,
  icicles: Icicles,
  petals: Petals,
  bunting: Bunting,
  leaves: Leaves,
  hearts: Hearts,
  atlas: Atlas,
  crescents: Crescents,
  flags: Flags,
  pennants: Pennants,
  party: Party,
  sunny: Sunny,
  school: School,
  civic: Civic,
}

export function Garland({ kind }: { kind: GarlandKind }) {
  const Unit = UNITS[kind]
  return (
    <div className="da-garland" aria-hidden="true">
      <div className="da-garland-row">
        {Array.from({ length: 18 }, (_, i) => (
          <Unit key={i} i={i} />
        ))}
      </div>
    </div>
  )
}
