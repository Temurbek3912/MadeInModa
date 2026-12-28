import { anim, circD, leafD, mapleD, rng, type PieceProps } from './util'

const TRUNK = '#5E4030'

export function AutumnTree(_: PieceProps) {
  const crown: Array<[number, number, number]> = [
    [85, 62, 42], [50, 84, 30], [120, 84, 31], [66, 38, 26], [106, 38, 26], [85, 98, 28], [28, 104, 18], [142, 104, 19],
  ]
  const r = rng(9)
  const cols = ['#C2452B', '#E8B23E', '#B5452A', '#D9822B', '#9A3A22']
  const leaves = Array.from({ length: 34 }, () => {
    const [cx, cy, cr] = crown[Math.floor(r() * crown.length)]
    const a = r() * Math.PI * 2
    const d = r() * cr * 0.85
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, s: 0.34 + r() * 0.3, rot: r() * 360, c: cols[Math.floor(r() * cols.length)] }
  })
  return (
    <svg viewBox="0 0 170 204" aria-hidden="true">
      <ellipse cx="86" cy="200" rx="58" ry="5" fill="#000" opacity=".16" />
      <path d="M76 200 Q80 164 78 128 L94 128 Q92 164 99 200 Z" fill={TRUNK} />
      <path d="M86 128 L94 128 Q92 164 99 200 L88 200 Z" fill="#000" opacity=".18" />
      <g stroke={TRUNK} strokeLinecap="round" fill="none">
        <path d="M84 132 Q60 112 46 92" strokeWidth="7" />
        <path d="M88 132 Q114 112 128 94" strokeWidth="7" />
        <path d="M86 136 Q88 110 85 84" strokeWidth="6" />
      </g>
      <g {...anim('da-sway')}>
        {crown.map(([x, y, rr], i) => <circle key={`s${i}`} cx={x + 4} cy={y + 5} r={rr} fill="#A8421F" opacity=".75" />)}
        {crown.map(([x, y, rr], i) => <circle key={`b${i}`} cx={x} cy={y} r={rr} fill="#E08A2E" />)}
        {crown.map(([x, y, rr], i) => <circle key={`h${i}`} cx={x - rr * 0.14} cy={y - rr * 0.16} r={rr * 0.72} fill="#F2B84A" />)}
        {crown.map(([x, y, rr], i) => <circle key={`t${i}`} cx={x - rr * 0.3} cy={y - rr * 0.34} r={rr * 0.34} fill="#F7D27A" />)}
        {leaves.map((l, i) => <path key={i} d={mapleD(l.x, l.y, l.s, l.rot)} fill={l.c} />)}
      </g>
      {[[38, 198, 20], [128, 199, -40], [60, 201, 70], [108, 201, 120]].map(([x, y, rot], i) => (
        <path key={i} d={mapleD(x, y, 0.5, rot)} fill={['#C2452B', '#E8B23E', '#D9822B', '#B5452A'][i]} />
      ))}
    </svg>
  )
}

export function Pumpkin({ c1 = '#F08A24', c2 = '#C96A14' }: PieceProps) {
  return (
    <svg viewBox="0 0 112 92" aria-hidden="true">
      <ellipse cx="56" cy="89" rx="44" ry="4" fill="#000" opacity=".18" />
      <ellipse cx="34" cy="56" rx="23" ry="28" fill={c2} />
      <ellipse cx="78" cy="56" rx="23" ry="28" fill={c2} />
      <ellipse cx="46" cy="55" rx="23" ry="30" fill={c1} />
      <ellipse cx="66" cy="55" rx="23" ry="30" fill={c1} />
      <ellipse cx="56" cy="54" rx="21" ry="31" fill={c1} />
      <path d="M46 26 Q36 55 46 84 M66 26 Q76 55 66 84 M56 24 Q56 55 56 86" stroke={c2} strokeWidth="2.2" fill="none" opacity=".75" />
      <ellipse cx="44" cy="40" rx="8" ry="14" fill="#fff" opacity=".14" transform="rotate(14 44 40)" />
      <path d="M52 26 Q50 14 58 8 L64 12 Q58 16 60 28Z" fill="#6B7A3A" />
      <path d="M62 20 Q78 12 76 26 Q74 32 68 28" stroke="#5F9A3F" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function Mushrooms(_: PieceProps) {
  return (
    <svg viewBox="0 0 104 78" aria-hidden="true">
      <ellipse cx="50" cy="75" rx="44" ry="3.4" fill="#000" opacity=".16" />
      <path d="M38 74 Q36 54 41 46 L59 46 Q64 54 62 74Z" fill="#F3E6CF" />
      <path d="M50 46 L59 46 Q64 54 62 74 L52 74Z" fill="#000" opacity=".08" />
      <path d="M20 48 Q22 14 50 12 Q78 14 80 48 Q50 56 20 48Z" fill="#D2403F" />
      <path d="M20 48 Q22 14 50 12 Q36 24 34 52 Q26 52 20 48Z" fill="#fff" opacity=".14" />
      {[[36, 28, 4.6], [58, 22, 5.4], [68, 38, 3.8], [48, 40, 3.4], [30, 41, 3]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity=".95" />)}
      <path d="M84 74 Q83 62 86 58 L94 58 Q97 62 96 74Z" fill="#F3E6CF" />
      <path d="M78 60 Q80 44 90 43 Q100 44 102 60 Q90 65 78 60Z" fill="#A9693A" />
      <path d="M6 76 q3 -10 6 0 M12 76 q4 -13 8 0 M92 76 q3 -9 6 0" stroke="#5FAE48" strokeWidth="2" fill="none" />
    </svg>
  )
}

export function LeafPile(_: PieceProps) {
  const r = rng(13)
  const cols = ['#C2452B', '#E8B23E', '#D9822B', '#9A3A22', '#B8892E']
  const leaves = Array.from({ length: 30 }, () => ({ x: 14 + r() * 102, y: 18 + r() * 28, rot: r() * 360, s: 0.5 + r() * 0.4, c: cols[Math.floor(r() * cols.length)] }))
  return (
    <svg viewBox="0 0 132 58" aria-hidden="true">
      <ellipse cx="66" cy="55" rx="58" ry="3" fill="#000" opacity=".14" />
      <path d="M4 56 Q22 22 66 18 Q110 22 128 56Z" fill="#B5702E" />
      {leaves.map((l, i) => <path key={i} d={mapleD(l.x, l.y + (l.x < 40 || l.x > 92 ? 8 : 0), l.s, l.rot)} fill={l.c} />)}
    </svg>
  )
}
