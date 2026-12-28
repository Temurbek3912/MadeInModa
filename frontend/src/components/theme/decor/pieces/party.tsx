import { anim, rng, star, type PieceProps } from './util'

function balloonD(cx: number, cy: number, r: number): string {
  const ry = r * 1.2
  return `M${cx} ${cy + ry} C${cx - r * 1.3} ${cy + ry * 0.55} ${cx - r * 1.12} ${cy - ry * 1.02} ${cx} ${cy - ry} C${cx + r * 1.12} ${cy - ry * 1.02} ${cx + r * 1.3} ${cy + ry * 0.55} ${cx} ${cy + ry}Z`
}
function heartD(cx: number, cy: number, r: number): string {
  const k = r / 20
  return `M${cx} ${cy + 24 * k} C${cx - 30 * k} ${cy + 4 * k} ${cx - 24 * k} ${cy - 18 * k} ${cx - 11 * k} ${cy - 18 * k} C${cx - 4 * k} ${cy - 18 * k} ${cx} ${cy - 12 * k} ${cx} ${cy - 8 * k} C${cx} ${cy - 12 * k} ${cx + 4 * k} ${cy - 18 * k} ${cx + 11 * k} ${cy - 18 * k} C${cx + 24 * k} ${cy - 18 * k} ${cx + 30 * k} ${cy + 4 * k} ${cx} ${cy + 24 * k}Z`
}

/**
 * Связка из трёх шаров на ленточках, привязана к маленькому подарку на земле.
 * Варианты: round (праздничные цвета), heart (8 Марта), flag (День независимости).
 */
export function Balloons({ variant = 'round', c1, c2, c3 }: PieceProps) {
  const cols = variant === 'heart'
    ? [c1 ?? '#E8456B', c2 ?? '#F58FA9', c3 ?? '#C42A52']
    : variant === 'flag'
      ? [c1 ?? '#0099B5', c2 ?? '#F4F8FC', c3 ?? '#1EB53A']
      : [c1 ?? '#FF5C8A', c2 ?? '#FFC93C', c3 ?? '#3FB6A8']
  const pos: Array<[number, number, number]> = [[26, 52, 19], [66, 38, 21], [47, 98, 18]]
  const knot = { x: 46, y: 196 }
  const draw = (cx: number, cy: number, r: number, c: string, i: number) => {
    const body = variant === 'heart' ? heartD(cx, cy, r * 1.05) : balloonD(cx, cy, r)
    const bottom = variant === 'heart' ? cy + 24 * (r * 1.05 / 20) : cy + r * 1.2
    return (
      <g key={i}>
        <path d={`M${cx} ${bottom + 3} Q${cx + (i - 1) * 6} ${(bottom + knot.y) / 2} ${knot.x} ${knot.y - 14}`} stroke="#9AA5B1" strokeWidth="1" fill="none" />
        <path d={body} fill={c} />
        <path d={body} fill="#000" opacity=".1" transform={`translate(${r * 0.12} ${r * 0.1})`} />
        <path d={body} fill={c} transform={`translate(${-r * 0.04} ${-r * 0.04}) scale(.97)`} style={{ transformOrigin: `${cx}px ${cy}px` }} />
        <ellipse cx={cx - r * 0.38} cy={cy - r * 0.45} rx={r * 0.18} ry={r * 0.3} fill="#fff" opacity=".55" transform={`rotate(24 ${cx - r * 0.38} ${cy - r * 0.45})`} />
        {variant !== 'heart' && <path d={`M${cx - 2.6} ${bottom + 3.6} L${cx} ${bottom - 0.6} L${cx + 2.6} ${bottom + 3.6}Z`} fill={c} />}
      </g>
    )
  }
  return (
    <svg viewBox="0 0 92 204" aria-hidden="true">
      <ellipse cx="46" cy="201" rx="18" ry="2.6" fill="#000" opacity=".16" />
      <g {...anim('da-sway')}>
        {pos.map(([x, y, r], i) => draw(x, y, r, cols[i], i))}
      </g>
      <rect x="35" y="184" width="22" height="16" rx="2.4" fill="#F2C14E" />
      <rect x="35" y="184" width="22" height="5" rx="2" fill="#fff" opacity=".2" />
      <rect x="44" y="184" width="4" height="16" fill="#E0505A" />
      <path d="M46 184 Q38 176 40 182 Q42 186 46 184Z M46 184 Q54 176 52 182 Q50 186 46 184Z" fill="#E0505A" />
    </svg>
  )
}

/** Торт с тремя свечками (пламя колышется). Для запасного «праздничного» набора. */
export function Cake({ c1 = '#F58FA9', c2 = '#FFF3E4', c3 = '#FFC93C' }: PieceProps) {
  return (
    <svg viewBox="0 0 120 112" aria-hidden="true">
      <ellipse cx="60" cy="109" rx="50" ry="3.6" fill="#000" opacity=".16" />
      <ellipse cx="60" cy="102" rx="54" ry="6" fill="#E6D6C4" />
      <rect x="10" y="68" width="100" height="34" rx="6" fill={c2} />
      <rect x="60" y="68" width="50" height="34" rx="6" fill="#000" opacity=".07" />
      <path d="M10 76 Q20 90 30 78 Q40 92 50 78 Q60 92 70 78 Q80 92 90 78 Q100 92 110 76 L110 68 L10 68Z" fill={c1} />
      <rect x="26" y="40" width="68" height="30" rx="5" fill={c1} />
      <rect x="60" y="40" width="34" height="30" rx="5" fill="#000" opacity=".1" />
      <path d="M26 48 Q34 60 42 50 Q50 62 58 50 Q66 62 74 50 Q82 62 90 49 L94 48 L94 40 L26 40Z" fill={c2} />
      {[[22, 88], [50, 92], [78, 90], [98, 86]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill={[c3, c1, '#3FB6A8', '#6C8CFF'][i]} />)}
      {[40, 60, 80].map((x, i) => (
        <g key={x}>
          <rect x={x - 2} y="22" width="4" height="18" rx="1.4" fill={[c3, '#3FB6A8', '#6C8CFF'][i]} />
          <path d={`M${x - 2} 28 l4 -3 M${x - 2} 33 l4 -3`} stroke="#fff" strokeWidth="1.2" opacity=".7" />
          <g {...anim('da-twinkle-s', -i * 0.5, { transformOrigin: `${x}px 20px` })}>
            <path d={`M${x} 10 Q${x + 4.6} 16 ${x} 21 Q${x - 4.6} 16 ${x} 10Z`} fill="#FF9F2E" />
            <path d={`M${x} 14 Q${x + 2.2} 17.4 ${x} 20 Q${x - 2.2} 17.4 ${x} 14Z`} fill="#FFE680" />
          </g>
        </g>
      ))}
    </svg>
  )
}

/** Салют (взрыв). Цвета — c1/c2; ставится ВЕРХНЕЙ привязкой (`top`), вспыхивает и гаснет по кругу. */
export function Fireworks({ c1 = '#FFC93C', c2 = '#FF5C8A', c3 = '#FFFFFF' }: PieceProps) {
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i * 22.5 * Math.PI) / 180
    const long = i % 2 === 0
    const r0 = 14, r1 = long ? 62 : 46
    return { x0: 80 + Math.cos(a) * r0, y0: 80 + Math.sin(a) * r0, x1: 80 + Math.cos(a) * r1, y1: 80 + Math.sin(a) * r1, long, i }
  })
  const r = rng(3)
  const sparks = Array.from({ length: 14 }, () => {
    const a = r() * Math.PI * 2
    const d = 66 + r() * 12
    return [80 + Math.cos(a) * d, 80 + Math.sin(a) * d, 1.1 + r() * 1.3] as const
  })
  return (
    <svg viewBox="0 0 160 160" aria-hidden="true">
      <g {...anim('da-burst')}>
        {rays.map(rr => (
          <g key={rr.i}>
            <line x1={rr.x0} y1={rr.y0} x2={rr.x1} y2={rr.y1} stroke={rr.long ? c1 : c2} strokeWidth={rr.long ? 4.2 : 3.2} strokeLinecap="round" />
            <circle cx={rr.x1} cy={rr.y1} r={rr.long ? 4.6 : 3.4} fill={rr.long ? c3 : c1} />
          </g>
        ))}
        {sparks.map(([x, y, rr], i) => <circle key={i} cx={x} cy={y} r={rr} fill={i % 2 ? c2 : c3} />)}
        <path d={star(80, 80, 9, 4)} fill={c3} />
      </g>
    </svg>
  )
}
