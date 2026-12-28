import { C, anim, star, type PieceProps } from './util'

const GOLD = '#E8B93F'
const GOLD_D = '#B8862B'

/**
 * Подвесной фонарь (фонус). Точка подвеса — (0,0), высота ≈ 44. Окна светятся
 * тёплым светом и тихо «дышат». `c` — цвет корпуса.
 */
export function LanternArt({ c }: { c: string }) {
  return (
    <g>
      <circle cx="0" cy="22" r="24" fill="#FFD76B" opacity=".16" {...anim('da-pulse')} />
      <circle cx="0" cy="1.4" r="2.2" fill="none" stroke={GOLD} strokeWidth="1.4" />
      <path d="M-4 3 L4 3 L8 9 L-8 9 Z" fill={GOLD} />
      <path d="M-8 9 Q-13 23 -8 36 L8 36 Q13 23 8 9 Z" fill={c} />
      <path d="M-8 9 Q-13 23 -8 36 L-3 36 Q-8 23 -4 9 Z" fill="#fff" opacity=".16" />
      <path d="M3 9 Q8 23 3 36 L8 36 Q13 23 8 9 Z" fill="#000" opacity=".16" />
      {[-3.6, 3.6].map(x => (
        <path key={x} d={`M${x - 2.4} 33 L${x - 2.4} 19 Q${x} 13 ${x + 2.4} 19 L${x + 2.4} 33 Z`} fill="#FFE9A8" {...anim('da-twinkle-s', x > 0 ? -0.9 : 0)} />
      ))}
      <path d="M-8 9 Q-13 23 -8 36 M8 9 Q13 23 8 36" fill="none" stroke={GOLD} strokeWidth="1.2" />
      <path d="M-8 36 L8 36 L5 40 L-5 40 Z" fill={GOLD} />
      <line x1="0" y1="40" x2="0" y2="45" stroke={GOLD} strokeWidth="1.2" />
      <circle cx="0" cy="46" r="1.8" fill={GOLD} />
    </g>
  )
}

/** Фонарь на подставке — стоит на земле. */
export function LanternStand({ c = '#1E8F96' }: PieceProps) {
  return (
    <svg viewBox="0 0 60 104" aria-hidden="true">
      <ellipse cx="30" cy="101" rx="20" ry="3.4" fill="#000" opacity=".2" />
      <path d="M16 100 L44 100 L40 90 L20 90 Z" fill={GOLD_D} />
      <rect x="27.4" y="62" width="5.2" height="30" fill={GOLD} />
      <g transform="translate(30 20)">
        <LanternArt c={c} />
      </g>
      <path d="M19 62 Q30 70 41 62" stroke={GOLD} strokeWidth="2.2" fill="none" />
    </svg>
  )
}

/** Мечеть: центральный купол, два малых, два минарета, портал, светящиеся окна. */
export function Mosque({ wall = '#EADFC8', dome = '#2BAFB0', domeDark = '#1B8A92', glow = '#FFD76B' }: PieceProps) {
  const minaret = (x: number) => (
    <g key={x}>
      <rect x={x - 6} y="46" width="12" height="100" fill={wall} />
      <rect x={x} y="46" width="6" height="100" fill="#000" opacity=".1" />
      <rect x={x - 9} y="66" width="18" height="5" rx="1.5" fill={domeDark} />
      <rect x={x - 9} y="96" width="18" height="5" rx="1.5" fill={domeDark} />
      <path d={`M${x - 8} 46 L${x + 8} 46 L${x} 20 Z`} fill={dome} />
      <path d={`M${x - 8} 46 L${x} 46 L${x} 20 Z`} fill="#fff" opacity=".18" />
      <line x1={x} y1="20" x2={x} y2="10" stroke={GOLD} strokeWidth="1.6" />
      <circle cx={x} cy="9" r="2.2" fill={GOLD} />
      <path d={`M${x - 2} 76 v10 q2 3 4 0 v-10 q-2 -3 -4 0Z`} fill={glow} {...anim('da-twinkle', -x * 0.01)} />
    </g>
  )
  const smallDome = (x: number) => (
    <g key={x}>
      <rect x={x - 14} y="80" width="28" height="12" fill={wall} />
      <path d={`M${x - 16} 82 Q${x - 16} 62 ${x} 58 Q${x + 16} 62 ${x + 16} 82 Z`} fill={dome} />
      <path d={`M${x - 16} 82 Q${x - 16} 62 ${x} 58 Q${x - 6} 66 ${x - 6} 82 Z`} fill="#fff" opacity=".2" />
      <path d={`M${x + 6} 82 Q${x + 6} 66 ${x} 58 Q${x + 16} 62 ${x + 16} 82 Z`} fill="#000" opacity=".16" />
      <line x1={x} y1="58" x2={x} y2="50" stroke={GOLD} strokeWidth="1.4" />
      <circle cx={x} cy="49" r="1.8" fill={GOLD} />
    </g>
  )
  return (
    <svg viewBox="0 0 220 152" aria-hidden="true">
      <ellipse cx="110" cy="149" rx="96" ry="4.4" fill="#000" opacity=".2" />
      {minaret(22)}
      {minaret(198)}
      <rect x="44" y="94" width="132" height="54" fill={wall} />
      <rect x="110" y="94" width="66" height="54" fill="#000" opacity=".08" />
      <rect x="40" y="90" width="140" height="8" rx="2" fill={domeDark} />
      {smallDome(62)}
      {smallDome(158)}
      <rect x="84" y="64" width="52" height="28" fill={wall} />
      <rect x="110" y="64" width="26" height="28" fill="#000" opacity=".08" />
      <path d="M80 66 Q80 22 110 14 Q140 22 140 66 Z" fill={dome} />
      <path d="M80 66 Q80 22 110 14 Q95 30 95 66 Z" fill="#fff" opacity=".2" />
      <path d="M125 66 Q125 30 110 14 Q140 22 140 66 Z" fill="#000" opacity=".16" />
      <path d="M92 64 Q94 34 110 18 M110 16 V64 M128 64 Q126 34 110 18" stroke={domeDark} strokeWidth="1.2" fill="none" opacity=".7" />
      <line x1="110" y1="14" x2="110" y2="2" stroke={GOLD} strokeWidth="1.8" />
      <path d="M112.4 3.4 A5 5 0 1 0 112.4 11.6 A4 4 0 1 1 112.4 3.4Z" fill={GOLD} />
      <path d="M94 148 V112 Q94 96 110 90 Q126 96 126 112 V148 Z" fill={domeDark} />
      <path d="M100 148 V114 Q100 102 110 98 Q120 102 120 114 V148 Z" fill={glow} opacity=".92" {...anim('da-twinkle-s')} />
      {[56, 72, 148, 164].map(x => (
        <path key={x} d={`M${x - 4.4} 134 V124 Q${x} 116 ${x + 4.4} 124 V134 Z`} fill={glow} {...anim(x % 2 ? 'da-twinkle' : 'da-twinkle-s', -x * 0.02)} />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${50 + i * 10.2} 104 l2.4 2.6 -2.4 2.6 -2.4 -2.6Z`} fill={GOLD} opacity=".85" />
      ))}
    </svg>
  )
}

/** Портал (пештак) — арка с орнаментом и золотой каймой. */
export function Portal({ tile = '#1E8F96', tile2 = '#176B78' }: PieceProps) {
  return (
    <svg viewBox="0 0 120 168" aria-hidden="true">
      <ellipse cx="60" cy="165" rx="52" ry="4" fill="#000" opacity=".2" />
      <path d="M8 164 V50 Q8 14 60 8 Q112 14 112 50 V164 Z" fill={tile} />
      <path d="M60 8 Q112 14 112 50 V164 H60 Z" fill="#000" opacity=".13" />
      <path d="M8 164 V50 Q8 14 60 8 Q34 18 34 52 V164 Z" fill="#fff" opacity=".1" />
      <path d="M8 164 V50 Q8 14 60 8 Q112 14 112 50 V164" fill="none" stroke={GOLD} strokeWidth="3" />
      <path d="M32 164 V74 Q32 42 60 34 Q88 42 88 74 V164 Z" fill="#17323F" />
      <path d="M32 164 V74 Q32 42 60 34 Q88 42 88 74 V164" fill="none" stroke={GOLD} strokeWidth="2.4" />
      <path d="M40 164 V78 Q40 52 60 45 Q80 52 80 78 V164 Z" fill="#FFD76B" opacity=".9" {...anim('da-twinkle-s')} />
      <path d="M50 164 V84 Q50 66 60 62 Q70 66 70 84 V164 Z" fill="#FFF2C4" opacity=".7" />
      {[24, 44, 64, 84, 104].map((y, i) => (
        <g key={y}>
          <path d={`M18 ${y + 6} l4 -4 4 4 -4 4Z M94 ${y + 6} l4 -4 4 4 -4 4Z`} fill={i % 2 ? GOLD : tile2} />
        </g>
      ))}
      <path d={star(60, 24, 9, 4, 8)} fill={GOLD} />
      <circle cx="60" cy="24" r="2.6" fill={tile} />
    </svg>
  )
}

/** Полумесяц со звездой на шесте — для краёв подвала. */
export function CrescentPole(_: PieceProps) {
  return (
    <svg viewBox="0 0 50 110" aria-hidden="true">
      <ellipse cx="25" cy="107" rx="14" ry="2.6" fill="#000" opacity=".2" />
      <rect x="23.6" y="40" width="2.8" height="66" fill={GOLD_D} />
      <circle cx="25" cy="36" r="3" fill={GOLD} />
      <path d="M31 14 A15 15 0 1 0 31 40 A12 12 0 1 1 31 14Z" fill={GOLD} />
      <path d="M31 14 A15 15 0 1 0 31 40 A12 12 0 1 1 31 14Z" fill="#fff" opacity=".18" transform="translate(-1.4 -1.2)" />
      <path d={star(36, 22, 5.6, 2.4)} fill={GOLD} {...anim('da-twinkle-s')} />
    </svg>
  )
}

/** Полумесяц с мерцающими звёздами — ставится верхней привязкой (`top`). */
export function Moon({ c = '#F2C95C' }: PieceProps) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="58" fill={c} opacity=".14" {...anim('da-pulse')} />
      <path d="M96.3 37.9 A46 46 0 1 0 62.5 105.5 A38 38 0 1 1 96.3 37.9Z" fill={c} />
      <path d="M96.3 37.9 A46 46 0 1 0 62.5 105.5 A38 38 0 1 1 96.3 37.9Z" fill="#fff" opacity=".22" transform="translate(-3 -2)" />
      <path d={star(82, 56, 9, 3.8)} fill={c} {...anim('da-twinkle-s')} />
      <path d={star(98, 76, 5.6, 2.4)} fill={c} {...anim('da-twinkle', -0.9)} />
      <path d={star(70, 84, 4, 1.8)} fill={c} {...anim('da-twinkle', -1.6)} />
    </svg>
  )
}

/** Блюдо-ляган со сладостями и орехами — угощение на праздничном дастархане. */
export function SweetsTray({ tile = '#1E8F96', tile2 = '#2F5DA8' }: PieceProps) {
  const sweets: Array<[number, number, string]> = [
    [60, 22, '#C98A3A'], [48, 30, '#E8B93F'], [72, 30, '#D9774A'], [38, 40, '#F2C95C'], [60, 38, '#B8601F'], [82, 40, '#E8B93F'],
    [28, 48, '#D9774A'], [48, 48, '#C98A3A'], [72, 48, '#F2C95C'], [92, 48, '#B8601F'],
  ]
  return (
    <svg viewBox="0 0 120 84" aria-hidden="true">
      <ellipse cx="60" cy="81" rx="52" ry="3.2" fill="#000" opacity=".18" />
      <path d="M44 80 L76 80 L72 72 L48 72Z" fill={tile2} />
      {sweets.map(([x, y, c], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="8" fill={c} />
          <circle cx={x - 2} cy={y - 2.4} r="5.4" fill="#fff" opacity=".18" />
          <path d={`M${x - 4} ${y + 1} q4 4 8 0`} stroke="#000" strokeWidth="1" fill="none" opacity=".16" />
        </g>
      ))}
      <path d="M4 58 Q6 74 60 76 Q114 74 116 58 Q60 66 4 58Z" fill={tile} />
      <path d="M4 58 Q60 66 116 58 Q114 52 60 50 Q6 52 4 58Z" fill="#F4F1E6" />
      <path d="M4 58 Q6 74 60 76 L60 66 Q30 64 4 58Z" fill="#fff" opacity=".14" />
      <path d="M60 66 L60 76 Q114 74 116 58 Q90 64 60 66Z" fill="#000" opacity=".12" />
      {[14, 28, 42, 56, 70, 84, 98].map((x, i) => <path key={x} d={`M${x} 56 l2.2 2.4 -2.2 2.4 -2.2 -2.4Z`} fill={i % 2 ? tile2 : '#C2384B'} />)}
      {[[22, 56], [98, 56], [108, 55], [14, 55]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y} q3 -5 6 0 q-3 4 -6 0Z`} fill="#D9B27A" />
      ))}
    </svg>
  )
}

export { C }
