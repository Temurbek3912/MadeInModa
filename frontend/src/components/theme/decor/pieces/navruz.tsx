import { anim, leafD, rng, type PieceProps } from './util'

/** Казан на очаге: пар поднимается, пламя дышит. Символ праздничного плова/сумаляка. */
export function Kazan(_: PieceProps) {
  const bricks: Array<[number, number, number]> = [[16, 78, 22], [38, 78, 20], [58, 78, 22], [80, 78, 20], [100, 78, 20], [26, 90, 20], [46, 90, 22], [68, 90, 20], [88, 90, 22]]
  return (
    <svg viewBox="0 0 136 112" aria-hidden="true">
      <ellipse cx="68" cy="109" rx="58" ry="3.6" fill="#000" opacity=".2" />
      {[34, 60, 86].map((x, i) => (
        <g key={x} {...anim('da-steam', -i * 1.4, { transformOrigin: `${x}px 24px` })}>
          <path d={`M${x} 26 q-6 -7 0 -13 q6 -5 1 -13`} stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".85" />
        </g>
      ))}
      <rect x="8" y="76" width="120" height="30" rx="4" fill="#B9825A" />
      {bricks.map(([x, y, w], i) => (
        <rect key={i} x={x} y={y} width={w - 2} height="12" rx="2.4" fill={i % 3 === 0 ? '#C9946A' : i % 3 === 1 ? '#A8714A' : '#B9825A'} />
      ))}
      <rect x="8" y="76" width="120" height="30" rx="4" fill="#000" opacity=".06" />
      <path d="M42 106 L42 96 Q68 84 94 96 L94 106Z" fill="#2A1A14" />
      <g {...anim('da-pulse', 0, { transformOrigin: '68px 106px' })}>
        <path d="M54 106 Q50 94 58 86 Q58 94 64 90 Q64 80 70 76 Q72 88 80 92 Q86 98 82 106Z" fill="#F2762E" />
        <path d="M60 106 Q58 98 64 94 Q66 100 70 96 Q72 100 76 106Z" fill="#FFC93C" />
      </g>
      <path d="M22 44 Q22 76 68 76 Q114 76 114 44 Z" fill="#33363D" />
      <path d="M22 44 Q22 76 68 76 L68 44Z" fill="#fff" opacity=".1" />
      <path d="M68 44 L114 44 Q114 76 68 76Z" fill="#000" opacity=".22" />
      <ellipse cx="68" cy="44" rx="46" ry="9" fill="#23262C" />
      <ellipse cx="68" cy="44" rx="40" ry="6" fill="#171A1F" />
      <path d="M22 44 Q14 44 14 52 Q14 60 22 58 M114 44 Q122 44 122 52 Q122 60 114 58" stroke="#33363D" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M40 62 q-4 -3 -8 -1 M96 62 q4 -3 8 -1" stroke="#fff" strokeWidth="1.6" opacity=".25" fill="none" />
      <path d="M44 56 Q68 66 92 56" stroke="#E8B93F" strokeWidth="2" fill="none" opacity=".7" />
    </svg>
  )
}

/** Дойра: бубен с кольцами, на ободе — узбекский орнамент. Опирается на землю. */
export function Doira({ tile = '#1E8F96', tile2 = '#C2384B' }: PieceProps) {
  const jingles = Array.from({ length: 9 }, (_, i) => {
    const a = (200 + i * 17.5) * (Math.PI / 180)
    return [50 + Math.cos(a) * 36, 52 + Math.sin(a) * 36] as const
  })
  const dots = Array.from({ length: 24 }, (_, i) => {
    const a = (i * 15 * Math.PI) / 180
    return [50 + Math.cos(a) * 44, 52 + Math.sin(a) * 44, i] as const
  })
  return (
    <svg viewBox="0 0 100 106" aria-hidden="true">
      <ellipse cx="50" cy="103" rx="30" ry="3" fill="#000" opacity=".18" />
      <circle cx="50" cy="52" r="49" fill="#8A5A36" />
      <circle cx="50" cy="52" r="49" fill="#000" opacity=".1" transform="translate(1.6 1.6)" />
      <circle cx="50" cy="52" r="49" fill="#A06B42" />
      {dots.map(([x, y, i]) => <circle key={i} cx={x} cy={y} r="2.1" fill={i % 2 ? '#E8B93F' : tile} />)}
      <circle cx="50" cy="52" r="40" fill="#F3E5CB" />
      <circle cx="50" cy="52" r="40" fill="none" stroke="#C9A878" strokeWidth="1.4" />
      <path d="M20 40 Q30 24 48 24" stroke="#fff" strokeWidth="3" fill="none" opacity=".5" strokeLinecap="round" />
      <g>
        {Array.from({ length: 8 }, (_, k) => <path key={k} d={leafD(50, 52, k * 45, 20, 6)} fill={k % 2 ? tile : tile2} />)}
        <circle cx="50" cy="52" r="6.4" fill="#E8B93F" />
        <circle cx="50" cy="52" r="3" fill={tile2} />
      </g>
      {jingles.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="3.6" fill="none" stroke="#C9A24A" strokeWidth="1.8" />
          <circle cx={x - 1} cy={y - 1} r="1" fill="#fff" opacity=".6" />
        </g>
      ))}
    </svg>
  )
}

/** Чаша с ростками пшеницы — главный символ Навруза (сумаляк, «майса»). */
export function SproutsBowl(_: PieceProps) {
  const r = rng(11)
  const blades = Array.from({ length: 26 }, (_, i) => {
    const x = 26 + (i / 25) * 58 + (r() - 0.5) * 3
    const h = 30 + r() * 30 - Math.abs(x - 55) * 0.28
    const lean = (x - 55) * 0.5 + (r() - 0.5) * 12
    return { x, h, lean, c: ['#5FAE48', '#7DC25C', '#4F9A3E', '#9AD36B'][i % 4] }
  })
  return (
    <svg viewBox="0 0 110 100" aria-hidden="true">
      <ellipse cx="55" cy="97" rx="40" ry="3.2" fill="#000" opacity=".16" />
      <g {...anim('da-sway-s')}>
        {blades.map((b, i) => (
          <path key={i} d={`M${b.x} 58 Q${b.x + b.lean * 0.3} ${58 - b.h * 0.6} ${b.x + b.lean} ${58 - b.h}`} stroke={b.c} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        ))}
      </g>
      <path d="M12 56 Q14 90 55 92 Q96 90 98 56 Z" fill="#F4F1E6" />
      <path d="M12 56 Q14 90 55 92 L55 56Z" fill="#fff" opacity=".35" />
      <path d="M55 56 L98 56 Q96 90 55 92Z" fill="#000" opacity=".1" />
      <ellipse cx="55" cy="56" rx="43" ry="7" fill="#1E8F96" />
      <ellipse cx="55" cy="56" rx="37" ry="4.6" fill="#8CC96A" opacity=".0" />
      <path d="M20 68 Q55 80 90 68" stroke="#1E8F96" strokeWidth="3" fill="none" />
      <path d="M26 76 Q55 88 84 76" stroke="#2F5DA8" strokeWidth="1.6" fill="none" />
      {[30, 42, 55, 68, 80].map((x, i) => <path key={x} d={`M${x} 71 l2.4 3 -2.4 3 -2.4 -3Z`} fill={i % 2 ? '#2F5DA8' : '#C2384B'} />)}
      <rect x="38" y="90" width="34" height="5" rx="2.4" fill="#1E8F96" />
    </svg>
  )
}
