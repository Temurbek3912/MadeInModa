import { leafD, rng, type PieceProps } from './util'

function PoppyHead({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <circle cx={x - r * 0.5} cy={y} r={r * 0.62} fill="#C8342B" />
      <circle cx={x + r * 0.5} cy={y} r={r * 0.62} fill="#B52B24" />
      <circle cx={x} cy={y - r * 0.5} r={r * 0.62} fill="#D7433A" />
      <circle cx={x} cy={y + r * 0.46} r={r * 0.6} fill="#B52B24" />
      <circle cx={x - r * 0.12} cy={y - r * 0.08} r={r * 0.62} fill="#C8342B" />
      <circle cx={x - r * 0.32} cy={y - r * 0.34} r={r * 0.22} fill="#E8665C" opacity=".7" />
      <circle cx={x} cy={y} r={r * 0.26} fill="#2B2118" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * 45 * Math.PI) / 180
        return <circle key={i} cx={x + Math.cos(a) * r * 0.4} cy={y + Math.sin(a) * r * 0.4} r={r * 0.05} fill="#2B2118" />
      })}
    </g>
  )
}

/** Несколько маков на стеблях — без движения (День Памяти — тихий). */
export function Poppies(_: PieceProps) {
  const heads: Array<[number, number, number, number]> = [[20, 52, 11, 4], [48, 30, 13, -2], [76, 46, 11.6, -5], [100, 66, 9, -3], [60, 72, 8.6, 6]]
  return (
    <svg viewBox="0 0 120 134" aria-hidden="true">
      <ellipse cx="60" cy="131" rx="50" ry="3.4" fill="#000" opacity=".2" />
      {heads.map(([x, y, , lean], i) => (
        <path key={i} d={`M${60 + (x - 60) * 0.5} 130 Q${60 + (x - 60) * 0.7} ${(130 + y) / 2} ${x} ${y + 6}`} stroke="#4C6B3F" strokeWidth="2.2" fill="none" strokeLinecap="round" transform={`rotate(${lean * 0.2} 60 130)`} />
      ))}
      <path d={leafD(52, 124, -150, 30, 6)} fill="#4C6B3F" />
      <path d={leafD(70, 126, -32, 28, 6)} fill="#5E7F50" />
      <path d={leafD(60, 116, -100, 22, 5)} fill="#6B8A58" />
      {heads.map(([x, y, r], i) => <PoppyHead key={i} x={x} y={y} r={r} />)}
    </svg>
  )
}

/** Красные гвоздики — их кладут к памятникам. */
export function Carnations(_: PieceProps) {
  const r = rng(31)
  const stems: Array<[number, number]> = [[18, 40], [38, 22], [58, 34], [76, 18], [94, 44]]
  return (
    <svg viewBox="0 0 112 132" aria-hidden="true">
      <ellipse cx="56" cy="129" rx="40" ry="3.2" fill="#000" opacity=".2" />
      {stems.map(([x, y], i) => (
        <path key={i} d={`M56 126 Q${(56 + x) / 2} ${(126 + y) / 2 + 10} ${x} ${y + 10}`} stroke="#4C6B3F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      ))}
      <path d={leafD(50, 116, -160, 26, 4.4)} fill="#5E7F50" />
      <path d={leafD(64, 116, -22, 26, 4.4)} fill="#4C6B3F" />
      {stems.map(([x, y], i) => {
        const pts = Array.from({ length: 11 }, (_, k) => {
          const a = (-180 + (k * 180) / 10) * (Math.PI / 180)
          const rr = k % 2 ? 10 : 13 + r() * 1.6
          return `${(x + Math.cos(a) * rr).toFixed(1)} ${(y - 2 + Math.sin(a) * rr * 0.72).toFixed(1)}`
        })
        return (
          <g key={i}>
            <path d={`M${x - 11} ${y + 6} L${pts.join(' L')} L${x + 11} ${y + 6} Q${x} ${y + 14} ${x - 11} ${y + 6}Z`} fill="#C8342B" />
            <path d={`M${x - 11} ${y + 6} L${pts.slice(0, 5).join(' L')} L${x} ${y + 6}Z`} fill="#E8665C" opacity=".5" />
            <path d={`M${x} ${y + 6} L${pts.slice(6).join(' L')} L${x + 11} ${y + 6}Z`} fill="#8E1F1A" opacity=".5" />
            <path d={`M${x - 6} ${y + 2} q6 -7 12 0`} stroke="#8E1F1A" strokeWidth="1" fill="none" />
            <path d={`M${x - 7} ${y + 12} L${x + 7} ${y + 12} L${x + 4} ${y + 17} L${x - 4} ${y + 17}Z`} fill="#4C6B3F" />
          </g>
        )
      })}
    </svg>
  )
}
