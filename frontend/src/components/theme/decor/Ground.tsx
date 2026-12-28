import type { GroundKind } from '@/lib/decor/types'

/**
 * «Пол» сцены: два слоя холмов (дальний светлее, ближний насыщеннее) и светлая
 * кромка. Один и тот же рисунок и в первом экране, и в подвале, и в превью админки.
 */
const COLORS: Record<GroundKind, { back: string; front: string; edge: string }> = {
  snow:   { back: '#D5E4F2', front: '#F4F8FC', edge: '#FFFFFF' },
  meadow: { back: '#9CCB74', front: '#68AE4E', edge: '#B8DE8E' },
  gold:   { back: '#EBCB72', front: '#D9AB48', edge: '#F5DE96' },
  leaves: { back: '#CF9456', front: '#AD6B32', edge: '#E0AE74' },
  garden: { back: '#C7E7B8', front: '#93CF8B', edge: '#DCF2CF' },
  sprouts:{ back: '#86C463', front: '#55A042', edge: '#A6D882' },
  dusk:   { back: '#2D6B78', front: '#1B4655', edge: '#4B8E9A' },
  lawn:   { back: '#8ACB78', front: '#3FA65A', edge: '#A9DD97' },
  night:  { back: '#2B4C7A', front: '#1B3358', edge: '#4A6FA3' },
  wood:   { back: '#C28A58', front: '#9A6339', edge: '#D9A877' },
  poppy:  { back: '#5E7F50', front: '#41603A', edge: '#7C9C6B' },
}

export function Ground({ kind, variant = 0 }: { kind: GroundKind; variant?: 0 | 1 }) {
  const c = COLORS[kind]
  const back = variant
    ? 'M0 100 L0 46 Q200 8 420 40 T860 34 T1240 44 T1440 30 L1440 100 Z'
    : 'M0 100 L0 40 Q240 6 480 36 T900 30 T1440 38 L1440 100 Z'
  const front = variant
    ? 'M0 100 L0 66 Q220 38 460 62 T900 58 T1440 64 L1440 100 Z'
    : 'M0 100 L0 62 Q180 40 400 60 T820 56 T1160 62 T1440 52 L1440 100 Z'
  return (
    <div className="da-ground">
      <svg viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={back} fill={c.back} />
        <path d={front} fill={c.front} />
        <path d={front} fill="none" stroke={c.edge} strokeWidth="3" opacity=".7" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  )
}
