import { anim, bloomD, circD, leafD, rng, type PieceProps } from './util'

const TRUNK = '#6B4A3A'

/** Цветущее дерево (абрикос/миндаль — визитная карточка Ферганской долины). */
export function BlossomTree(_: PieceProps) {
  const crown: Array<[number, number, number]> = [
    [85, 64, 42], [50, 86, 30], [120, 86, 31], [66, 40, 26], [106, 40, 26], [85, 100, 28], [28, 106, 18], [142, 106, 19],
  ]
  const r = rng(5)
  const flowers = Array.from({ length: 26 }, () => {
    const [cx, cy, cr] = crown[Math.floor(r() * crown.length)]
    const a = r() * Math.PI * 2
    const d = r() * cr * 0.8
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3 + r() * 2.6] as const
  })
  return (
    <svg viewBox="0 0 170 204" aria-hidden="true">
      <ellipse cx="86" cy="200" rx="58" ry="5" fill="#000" opacity=".16" />
      <path d="M30 200 Q86 184 142 200 Z" fill="#7FBF63" />
      <path d="M76 200 Q80 164 78 130 L94 130 Q92 164 99 200 Z" fill={TRUNK} />
      <path d="M86 130 L94 130 Q92 164 99 200 L88 200 Z" fill="#000" opacity=".16" />
      <g stroke={TRUNK} strokeLinecap="round" fill="none">
        <path d="M84 134 Q60 114 46 94" strokeWidth="7" />
        <path d="M88 134 Q114 114 128 96" strokeWidth="7" />
        <path d="M86 138 Q88 112 85 86" strokeWidth="6" />
      </g>
      <g {...anim('da-sway')}>
        {crown.map(([x, y, rr], i) => <circle key={`s${i}`} cx={x + 4} cy={y + 5} r={rr} fill="#E58AAA" opacity=".7" />)}
        {crown.map(([x, y, rr], i) => <circle key={`b${i}`} cx={x} cy={y} r={rr} fill="#F2A9C0" />)}
        {crown.map(([x, y, rr], i) => <circle key={`h${i}`} cx={x - rr * 0.14} cy={y - rr * 0.16} r={rr * 0.72} fill="#F8C9D7" />)}
        {crown.map(([x, y, rr], i) => <circle key={`t${i}`} cx={x - rr * 0.3} cy={y - rr * 0.34} r={rr * 0.36} fill="#FDE4EC" />)}
        <path d={flowers.map(([x, y, rr]) => bloomD(x, y, rr)).join('')} fill="#FFFFFF" opacity=".95" />
        <path d={flowers.map(([x, y]) => circD(x, y, 1)).join('')} fill="#F5B53A" />
      </g>
    </svg>
  )
}

function TulipHead({ x, top, color, delay, h = 110 }: { x: number; top: number; color: string; delay: number; h?: number }) {
  return (
    <g {...anim('da-sway-s', delay)}>
      <path d={`M${x} ${h} Q${x + 2} ${top + 34} ${x} ${top + 18}`} stroke="#4F9A3E" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <path d={`M${x} ${h} Q${x - 20} ${h - 22} ${x - 15} ${h - 44} Q${x - 6} ${h - 26} ${x} ${h}Z`} fill="#5FAE48" />
      <path d={`M${x} ${h} Q${x + 20} ${h - 18} ${x + 16} ${h - 40} Q${x + 6} ${h - 24} ${x} ${h}Z`} fill="#4F9A3E" />
      <path d={`M${x - 9} ${top} Q${x - 10} ${top + 18} ${x} ${top + 24} Q${x + 10} ${top + 18} ${x + 9} ${top} L${x + 5} ${top + 7} L${x} ${top - 5} L${x - 5} ${top + 7}Z`} fill={color} />
      <path d={`M${x - 9} ${top} Q${x - 10} ${top + 18} ${x} ${top + 24} L${x} ${top + 8}Z`} fill="#fff" opacity=".2" />
      <path d={`M${x + 9} ${top} Q${x + 10} ${top + 18} ${x} ${top + 24} L${x} ${top + 8}Z`} fill="#000" opacity=".14" />
    </g>
  )
}

export function Tulips({ c1 = '#E8456B', c2 = '#F58FA9', c3 = '#FFC93C' }: PieceProps) {
  return (
    <svg viewBox="0 0 110 114" aria-hidden="true">
      <ellipse cx="55" cy="111" rx="46" ry="3.6" fill="#000" opacity=".14" />
      <TulipHead x={24} top={34} color={c1} delay={0} />
      <TulipHead x={84} top={26} color={c3} delay={-1.6} />
      <TulipHead x={54} top={8} color={c2} delay={-0.8} />
    </svg>
  )
}

export function Butterfly({ c1 = '#F58FA9', c2 = '#FFD76B' }: PieceProps) {
  return (
    <svg viewBox="0 0 60 46" aria-hidden="true">
      <g {...anim('da-flap')}>
        <path d="M30 22 Q3 0 4 18 Q6 31 30 26Z" fill={c1} />
        <path d="M30 26 Q8 31 12 41 Q23 45 30 30Z" fill={c2} />
        <circle cx="13" cy="15" r="3" fill="#fff" opacity=".8" />
      </g>
      <g {...anim('da-flap-r')}>
        <path d="M30 22 Q57 0 56 18 Q54 31 30 26Z" fill={c1} />
        <path d="M30 26 Q52 31 48 41 Q37 45 30 30Z" fill={c2} />
        <circle cx="47" cy="15" r="3" fill="#fff" opacity=".8" />
      </g>
      <ellipse cx="30" cy="24" rx="1.9" ry="9.5" fill="#3A2A2A" />
      <path d="M30 15 Q27 7 23 5 M30 15 Q33 7 37 5" stroke="#3A2A2A" strokeWidth="1" fill="none" />
    </svg>
  )
}

export function Daisies(_: PieceProps) {
  const heads: Array<[number, number, number]> = [[18, 26, 11], [42, 14, 13], [64, 30, 10]]
  return (
    <svg viewBox="0 0 82 66" aria-hidden="true">
      <ellipse cx="41" cy="63" rx="34" ry="2.8" fill="#000" opacity=".12" />
      {heads.map(([x, y, r], i) => (
        <g key={i} {...anim('da-sway-s', -i * 1.1)}>
          <path d={`M${x} 64 Q${x + (i - 1) * 3} ${y + 26} ${x} ${y + 4}`} stroke="#4F9A3E" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d={leafD(x, 62, -60 + i * 14, 14, 3.6)} fill="#5FAE48" />
          <path d={[0, 1, 2, 3, 4, 5, 6, 7].map(k => leafD(x, y, k * 45, r, r * 0.26)).join('')} fill="#FFFFFF" />
          <path d={[0, 1, 2, 3, 4, 5, 6, 7].map(k => leafD(x, y, k * 45 + 22, r * 0.8, r * 0.2)).join('')} fill="#EEF3F8" />
          <circle cx={x} cy={y} r={r * 0.3} fill="#F5B53A" />
        </g>
      ))}
    </svg>
  )
}
