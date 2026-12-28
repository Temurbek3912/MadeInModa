import { anim, type PieceProps } from './util'

const BLUE = '#0099B5'
const GREEN = '#1EB53A'
const RED = '#CE1126'
const X0 = 12
const X1 = 96
const AMP = 2.6
const PHASE = 0.4

/** «Ветер» вдоль полотнища: у древка почти нет, к краю — сильнее. */
const wave = (x: number): number => {
  const t = (x - X0) / (X1 - X0)
  return Math.sin(t * Math.PI * 2.2 + PHASE) * AMP * (t * 0.8 + 0.2)
}

/** Волнистая полоса флага между y0 и y1. */
function band(y0: number, y1: number): string {
  const n = 12
  const xs = Array.from({ length: n + 1 }, (_, i) => X0 + ((X1 - X0) * i) / n)
  const top = xs.map(x => `${x.toFixed(1)} ${(y0 + wave(x)).toFixed(1)}`)
  const bot = [...xs].reverse().map(x => `${x.toFixed(1)} ${(y1 + wave(x)).toFixed(1)}`)
  return `M${top.join('L')}L${bot.join('L')}Z`
}

/** Звёзды: 12 штук тремя рядами (3, 4, 5) справа от полумесяца. */
const STARS: Array<[number, number]> = []
;([[3, 15.4], [4, 19.2], [5, 23]] as const).forEach(([n, y]) => {
  const start = X0 + 18 + (5 - n) * 1.8
  for (let i = 0; i < n; i++) STARS.push([start + i * 3.6, y])
})

/**
 * Флагшток с государственным флагом Узбекистана: голубая, белая и зелёная
 * полосы с тонкими красными линиями, полумесяц и 12 звёзд.
 */
export function FlagPole(_: PieceProps) {
  const cx = X0 + 8.4
  const cy = 19.2
  return (
    <svg viewBox="0 0 108 176" aria-hidden="true">
      <ellipse cx="9" cy="173" rx="12" ry="2.6" fill="#000" opacity=".2" />
      <rect x="7.4" y="8" width="3.4" height="164" rx="1.4" fill="#C9CFD6" />
      <rect x="9.2" y="8" width="1.6" height="164" fill="#000" opacity=".12" />
      <circle cx="9" cy="6" r="4.4" fill="#E8B93F" />
      <circle cx="8" cy="5" r="1.6" fill="#fff" opacity=".6" />
      <path d="M2 172 L16 172 L14 166 L4 166Z" fill="#9AA3AD" />
      <g {...anim('da-wave', 0, { transformOrigin: '12px 34px' })}>
        <path d={band(12, 26.3)} fill={BLUE} />
        <path d={band(26.3, 27.3)} fill={RED} />
        <path d={band(27.3, 41.6)} fill="#FFFFFF" />
        <path d={band(41.6, 42.6)} fill={RED} />
        <path d={band(42.6, 57)} fill={GREEN} />
        <path d={band(12, 57)} fill="#000" opacity=".07" />
        <g transform={`translate(0 ${wave(cx).toFixed(2)})`}>
          <path d={`M${cx + 2} ${cy - 5.2} A5.2 5.2 0 1 0 ${cx + 2} ${cy + 5.2} A4.1 4.1 0 1 1 ${cx + 2} ${cy - 5.2}Z`} fill="#fff" />
        </g>
        {STARS.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y + wave(x)} r="0.95" fill="#fff" />
        ))}
      </g>
    </svg>
  )
}
