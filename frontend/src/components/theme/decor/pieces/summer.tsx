import { anim, circD, leafD, rng, type PieceProps } from './util'

/** Солнце: лучи медленно вращаются, диск «дышит». Для верхнего угла первого экрана. */
export function Sun(_: PieceProps) {
  const rays = Array.from({ length: 18 }, (_, i) => {
    const a = (i * 20 * Math.PI) / 180
    const long = i % 2 === 0
    const r0 = 56, r1 = long ? 94 : 78
    const w = (long ? 6 : 5) * (Math.PI / 180)
    const p = (rr: number, aa: number) => `${(100 + Math.cos(aa) * rr).toFixed(1)} ${(100 + Math.sin(aa) * rr).toFixed(1)}`
    return { d: `M${p(r0, a - w)} L${p(r1, a)} L${p(r0, a + w)}Z`, long }
  })
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="98" fill="#FFE08A" opacity=".28" {...anim('da-pulse')} />
      <g {...anim('da-spin')}>
        {rays.map((r, i) => <path key={i} d={r.d} fill={r.long ? '#FFC93C' : '#FFD966'} />)}
      </g>
      <circle cx="100" cy="100" r="50" fill="#FFC93C" />
      <circle cx="100" cy="100" r="44" fill="#FFD25A" />
      <circle cx="94" cy="94" r="34" fill="#FFDD7A" />
      <circle cx="86" cy="86" r="14" fill="#FFF0B8" opacity=".7" />
    </svg>
  )
}

export function Sunflower(_: PieceProps) {
  const seeds = Array.from({ length: 46 }, (_, i) => {
    const a = i * 2.39996
    const rr = 1.9 * Math.sqrt(i + 1)
    return [46 + Math.cos(a) * rr, 52 + Math.sin(a) * rr] as const
  })
  return (
    <svg viewBox="0 0 92 164" aria-hidden="true">
      <ellipse cx="46" cy="161" rx="24" ry="3.2" fill="#000" opacity=".14" />
      <path d="M46 160 Q42 112 46 66" stroke="#4F8F3A" strokeWidth="4.4" fill="none" strokeLinecap="round" />
      <path d={leafD(45, 128, -150, 36, 10)} fill="#5FAE48" />
      <path d={leafD(46, 108, -28, 32, 9)} fill="#4F9A3E" />
      <g {...anim('da-sway')} style={{ transformOrigin: '50% 100%' }}>
        <g>
          {Array.from({ length: 18 }, (_, k) => leafD(46, 52, k * 20, 30, 7.4)).map((d, i) => <path key={i} d={d} fill="#F6B930" />)}
          {Array.from({ length: 18 }, (_, k) => leafD(46, 52, k * 20 + 10, 25, 6.4)).map((d, i) => <path key={i} d={d} fill="#FFD35C" />)}
          <circle cx="46" cy="52" r="15.4" fill="#5B3A1E" />
          <circle cx="46" cy="52" r="11" fill="#7A4E26" />
          {seeds.map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".9" fill="#2E1C0E" />)}
        </g>
      </g>
    </svg>
  )
}

export function Watermelon(_: PieceProps) {
  const seeds: Array<[number, number, number]> = [[92, 28, 20], [108, 36, -10], [124, 28, 12], [100, 46, 0], [116, 48, 18]]
  return (
    <svg viewBox="0 0 152 68" aria-hidden="true">
      <ellipse cx="76" cy="65" rx="70" ry="3.2" fill="#000" opacity=".16" />
      <ellipse cx="34" cy="40" rx="30" ry="25" fill="#2F8F46" />
      <path d="M12 40 Q34 22 56 40 M18 50 Q34 36 50 50 M24 28 Q34 20 44 28" stroke="#1F6E34" strokeWidth="3.4" fill="none" />
      <ellipse cx="26" cy="32" rx="9" ry="5" fill="#fff" opacity=".2" transform="rotate(-24 26 32)" />
      <path d="M72 16 A40 40 0 0 0 148 16Z" fill="#2F8F46" />
      <path d="M76 16 A36 36 0 0 0 144 16Z" fill="#EAF6DA" />
      <path d="M80 16 A32 32 0 0 0 140 16Z" fill="#EC4A5F" />
      <path d="M80 16 A32 32 0 0 0 140 16Z" fill="#fff" opacity=".1" transform="translate(-1 -1)" />
      {seeds.map(([x, y, rot], i) => (
        <path key={i} d="M0 -3 Q2.6 0 0 4 Q-2.6 0 0 -3Z" fill="#2A1A14" transform={`translate(${x} ${y}) rotate(${rot})`} />
      ))}
      <path d="M72 16 H148" stroke="#1F6E34" strokeWidth="1.2" />
    </svg>
  )
}

export function Parasol({ c1 = '#F2705F', c2 = '#FFFFFF' }: PieceProps) {
  const gores = Array.from({ length: 6 }, (_, i) => i)
  const x0 = 14, x1 = 126, cx = 70, base = 62
  return (
    <svg viewBox="0 0 140 156" aria-hidden="true">
      <ellipse cx="70" cy="153" rx="44" ry="4" fill="#000" opacity=".16" />
      <path d="M26 154 Q70 140 114 154Z" fill="#E7C46A" />
      <g transform="rotate(-8 70 150)">
        <rect x="68" y="30" width="4.4" height="122" rx="2" fill="#8C6446" />
        {gores.map(i => {
          const a = x0 + ((x1 - x0) / 6) * i
          const b = x0 + ((x1 - x0) / 6) * (i + 1)
          const m = (a + b) / 2
          return (
            <g key={i}>
              <path d={`M${cx} 18 Q${a + 2} 22 ${a} ${base} Q${m} ${base + 9} ${b} ${base} Q${b - 2} 22 ${cx} 18Z`} fill={i % 2 ? c2 : c1} />
            </g>
          )
        })}
        <path d={`M${cx} 18 Q${x1 - 2} 22 ${x1} ${base} Q${x1 - 20} ${base + 6} ${cx} ${base} Z`} fill="#000" opacity=".1" />
        <circle cx={cx} cy="15" r="3.6" fill="#8C6446" />
      </g>
    </svg>
  )
}
