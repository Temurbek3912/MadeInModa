import { anim, circD, leafD, rng, star, type PieceProps } from './util'

function Rose({ x, y, r, c1, c2 }: { x: number; y: number; r: number; c1: string; c2: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={c1} />
      <circle cx={x} cy={y} r={r} fill="#000" opacity=".1" />
      <circle cx={x - r * 0.06} cy={y - r * 0.08} r={r * 0.9} fill={c1} />
      <circle cx={x - r * 0.1} cy={y - r * 0.12} r={r * 0.62} fill={c2} />
      <path d={`M${x - r * 0.5} ${y - r * 0.1} Q${x} ${y - r * 0.7} ${x + r * 0.5} ${y - r * 0.05} Q${x + r * 0.2} ${y + r * 0.45} ${x - r * 0.25} ${y + r * 0.2} Q${x - r * 0.1} ${y - r * 0.2} ${x + r * 0.15} ${y - r * 0.08}`} fill="none" stroke={c1} strokeWidth={r * 0.14} strokeLinecap="round" opacity=".85" />
      <ellipse cx={x - r * 0.42} cy={y - r * 0.5} rx={r * 0.16} ry={r * 0.26} fill="#fff" opacity=".4" transform={`rotate(32 ${x - r * 0.42} ${y - r * 0.5})`} />
    </g>
  )
}

function MimosaPuff({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g>
      <path d={circD(x, y, 5 * s) + circD(x - 5.4 * s, y + 3 * s, 4 * s) + circD(x + 5.4 * s, y + 3 * s, 4 * s) + circD(x - 2 * s, y + 7 * s, 4 * s) + circD(x + 3 * s, y + 7.4 * s, 3.8 * s)} fill="#FFD43B" />
      <path d={circD(x - 1.4 * s, y - 0.8 * s, 2.4 * s) + circD(x + 4 * s, y + 3.2 * s, 2 * s)} fill="#FFE680" />
    </g>
  )
}

/** Ваза с цветами. variant: roses (розы) | mimosa (мимоза — главный цветок 8 Марта). */
export function Bouquet({ variant = 'roses' }: PieceProps) {
  const mimosa = variant === 'mimosa'
  const r = rng(mimosa ? 21 : 22)
  const puffs = Array.from({ length: 11 }, (_, i) => {
    const a = (-70 + i * 14 + (r() - 0.5) * 8) * (Math.PI / 180)
    const d = 20 + r() * 34
    return [60 + Math.sin(a) * d * 1.05, 58 - Math.cos(a) * d * 0.9, 0.78 + r() * 0.4] as const
  })
  return (
    <svg viewBox="0 0 120 148" aria-hidden="true">
      <ellipse cx="60" cy="145" rx="30" ry="3.4" fill="#000" opacity=".16" />
      <g {...anim('da-sway-s')}>
        {[-1, 0, 1, -0.5, 0.6].map((k, i) => (
          <path key={i} d={`M60 112 Q${60 + k * 14} 86 ${60 + k * 34} ${58 - (i % 3) * 6}`} stroke="#4F9A3E" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        ))}
        <path d={leafD(56, 100, -140, 26, 7)} fill="#5FAE48" />
        <path d={leafD(64, 100, -40, 26, 7)} fill="#4F9A3E" />
        <path d={leafD(60, 92, -100, 22, 6)} fill="#6DBA52" />
        {mimosa
          ? puffs.map(([x, y, s], i) => <MimosaPuff key={i} x={x} y={y} s={s} />)
          : (
            <>
              <Rose x={34} y={62} r={15} c1="#E8456B" c2="#F37A94" />
              <Rose x={86} y={58} r={15} c1="#F2708F" c2="#F9A7BC" />
              <Rose x={60} y={40} r={17} c1="#C42A52" c2="#E0527A" />
              <Rose x={58} y={74} r={12} c1="#F58FA9" c2="#FBC1D0" />
              <path d={star(98, 82, 4, 1.8)} fill="#FFD76B" />
            </>
          )}
      </g>
      <path d="M38 112 Q36 130 44 142 L76 142 Q84 130 82 112 Z" fill="#2E8C86" />
      <path d="M38 112 Q36 130 44 142 L52 142 Q46 128 48 112 Z" fill="#fff" opacity=".16" />
      <path d="M70 112 Q74 128 68 142 L76 142 Q84 130 82 112 Z" fill="#000" opacity=".16" />
      <rect x="35" y="108" width="50" height="8" rx="3.4" fill="#3FA89F" />
      <path d="M42 126 q4 -5 8 0 q4 5 8 0 q4 -5 8 0 q4 5 8 0" stroke="#F4F1E6" strokeWidth="1.6" fill="none" opacity=".85" />
    </svg>
  )
}

/** Куст мимозы: пушистые жёлтые шарики на зелени. */
export function MimosaBush(_: PieceProps) {
  const r = rng(7)
  const crown: Array<[number, number, number]> = [[75, 62, 36], [42, 80, 26], [108, 80, 26], [60, 44, 22], [92, 44, 22], [75, 96, 24]]
  const puffs = Array.from({ length: 24 }, () => {
    const [cx, cy, cr] = crown[Math.floor(r() * crown.length)]
    const a = r() * Math.PI * 2
    const d = r() * cr * 0.85
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0.7 + r() * 0.5] as const
  })
  return (
    <svg viewBox="0 0 150 138" aria-hidden="true">
      <ellipse cx="75" cy="134" rx="50" ry="4.6" fill="#000" opacity=".16" />
      <path d="M70 134 Q72 112 70 96 L80 96 Q78 112 82 134Z" fill="#6B4A3A" />
      <g {...anim('da-sway')}>
        {crown.map(([x, y, rr], i) => <circle key={`s${i}`} cx={x + 3} cy={y + 4} r={rr} fill="#5A9A45" />)}
        {crown.map(([x, y, rr], i) => <circle key={`b${i}`} cx={x} cy={y} r={rr} fill="#6FB257" />)}
        {crown.map(([x, y, rr], i) => <circle key={`h${i}`} cx={x - rr * 0.14} cy={y - rr * 0.16} r={rr * 0.7} fill="#86C56B" />)}
        {puffs.map(([x, y, s], i) => <MimosaPuff key={i} x={x} y={y} s={s} />)}
      </g>
    </svg>
  )
}
