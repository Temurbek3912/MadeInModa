import { anim, leafD, star, type PieceProps } from './util'

/** Стопка книг с яблоком наверху — символ Дня учителя. */
export function BookStack({ c1 = '#8E2F4B', c2 = '#2F5D50', c3 = '#E0A82E' }: PieceProps) {
  const books: Array<[number, number, number, number, string]> = [
    [4, 88, 98, 18, c1], [12, 70, 84, 18, c2], [2, 54, 92, 16, c3], [14, 38, 74, 16, '#2F5DA8'],
  ]
  return (
    <svg viewBox="0 0 108 112" aria-hidden="true">
      <ellipse cx="54" cy="109" rx="48" ry="3.4" fill="#000" opacity=".18" />
      {books.map(([x, y, w, h, c], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={h} rx="2.6" fill={c} />
          <rect x={x} y={y} width={w} height={h} rx="2.6" fill="#000" opacity=".12" />
          <rect x={x + 5} y={y + 2} width={w - 6} height={h - 4} rx="1.6" fill="#F6EEDC" />
          <path d={`M${x + 5} ${y + h / 2} H${x + w - 3}`} stroke="#D9CBB0" strokeWidth=".9" />
          <rect x={x} y={y} width="6" height={h} rx="2.6" fill={c} />
          <rect x={x} y={y} width="6" height={h} rx="2.6" fill="#fff" opacity=".2" />
          <rect x={x + 7} y={y + h / 2 - 1.4} width="2" height="2.8" fill="#E8B93F" opacity=".9" />
        </g>
      ))}
      <g {...anim('da-sway-s', 0, { transformOrigin: '60px 38px' })}>
        <path d="M60 34 Q58 24 62 18" stroke="#6B4A3A" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d={leafD(61, 22, -30, 14, 4)} fill="#5FAE48" />
        <path d="M60 32 C48 22 40 30 42 40 C44 50 54 52 60 48 C66 52 76 50 78 40 C80 30 72 22 60 32Z" fill="#D8352F" />
        <path d="M60 32 C48 22 40 30 42 40 C44 50 54 52 60 48 L60 32Z" fill="#fff" opacity=".12" />
        <path d="M60 48 C66 52 76 50 78 40 C80 30 72 22 60 32Z" fill="#000" opacity=".12" />
        <ellipse cx="50" cy="35" rx="2.6" ry="4.4" fill="#fff" opacity=".5" transform="rotate(24 50 35)" />
      </g>
    </svg>
  )
}

/** Глобус на подставке — вращается очень медленно. */
export function Globe(_: PieceProps) {
  return (
    <svg viewBox="0 0 100 124" aria-hidden="true">
      <ellipse cx="50" cy="121" rx="30" ry="3" fill="#000" opacity=".18" />
      <path d="M32 120 L68 120 L64 112 L36 112Z" fill="#8A5A36" />
      <rect x="47" y="96" width="6" height="18" fill="#B8862B" />
      <path d="M14 70 A38 38 0 0 0 86 70" fill="none" stroke="#B8862B" strokeWidth="3" strokeLinecap="round" />
      <g transform="rotate(-18 50 52)">
        <circle cx="50" cy="52" r="34" fill="#4C8DE0" />
        <g {...anim('da-pulse', 0, { transformOrigin: '50px 52px' })}>
          <path d="M30 34 Q40 24 50 30 Q56 38 48 44 Q44 52 36 50 Q26 46 30 34Z M56 52 Q68 46 76 56 Q76 68 64 72 Q56 66 56 52Z" fill="#6DBA52" />
          <path d="M60 28 Q68 26 72 34 Q66 38 60 34Z" fill="#8FCB6B" />
        </g>
        <circle cx="50" cy="52" r="34" fill="none" stroke="#fff" strokeWidth="1" opacity=".45" />
        <ellipse cx="50" cy="52" rx="34" ry="12" fill="none" stroke="#fff" strokeWidth=".9" opacity=".4" />
        <ellipse cx="50" cy="52" rx="14" ry="34" fill="none" stroke="#fff" strokeWidth=".9" opacity=".4" />
        <path d="M24 38 A34 34 0 0 1 44 20" stroke="#fff" strokeWidth="4" fill="none" opacity=".35" strokeLinecap="round" />
        <path d="M50 52 m22 -14 a34 34 0 0 1 -6 44 a34 34 0 0 0 6 -44Z" fill="#000" opacity=".16" />
      </g>
      <circle cx="50" cy="14" r="2.6" fill="#B8862B" />
    </svg>
  )
}

/** Школьная доска на ножках: формула, схема и меловая звезда. */
export function Chalkboard({ c1 = '#F4F1E6', c2 = '#F2C14E' }: PieceProps) {
  return (
    <svg viewBox="0 0 150 120" aria-hidden="true">
      <ellipse cx="75" cy="117" rx="58" ry="3.2" fill="#000" opacity=".18" />
      <path d="M28 84 L18 117 M122 84 L132 117" stroke="#7A5638" strokeWidth="4.6" strokeLinecap="round" />
      <rect x="8" y="6" width="134" height="82" rx="5" fill="#8A5A36" />
      <rect x="8" y="6" width="134" height="82" rx="5" fill="#fff" opacity=".07" />
      <rect x="15" y="13" width="120" height="68" rx="2.6" fill="#2F5D50" />
      <rect x="15" y="13" width="120" height="68" rx="2.6" fill="#000" opacity=".1" />
      <path d="M22 30 H66 M22 42 H58 M22 54 H62" stroke={c1} strokeWidth="2.2" strokeLinecap="round" opacity=".92" />
      <path d="M26 66 l5 -9 5 9 5 -9 5 9" stroke={c2} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M82 28 H128 M96 28 V68 M96 48 H116" stroke={c1} strokeWidth="1.8" strokeLinecap="round" opacity=".75" />
      <circle cx="112" cy="62" r="8" stroke={c1} strokeWidth="1.8" fill="none" opacity=".75" />
      <path d={star(116, 38, 7, 3)} fill={c2} {...anim('da-twinkle-s')} />
      <rect x="12" y="84" width="126" height="5" rx="2" fill="#6E4A2E" />
      <rect x="86" y="80" width="14" height="4" rx="1.4" fill="#F4F1E6" />
      <rect x="104" y="81" width="10" height="3" rx="1.2" fill="#F2C14E" />
    </svg>
  )
}

/** Весы Фемиды на постаменте — для Дня Конституции. */
export function Scales(_: PieceProps) {
  const gold = '#E0A82E', goldD = '#B8862B'
  return (
    <svg viewBox="0 0 120 128" aria-hidden="true">
      <ellipse cx="60" cy="125" rx="36" ry="3" fill="#000" opacity=".2" />
      <path d="M32 124 L88 124 L82 112 L38 112Z" fill="#2E4468" />
      <rect x="44" y="108" width="32" height="6" rx="2" fill={goldD} />
      <rect x="56.6" y="26" width="6.8" height="84" rx="2.4" fill={gold} />
      <rect x="61" y="26" width="2.4" height="84" fill="#000" opacity=".14" />
      <circle cx="60" cy="22" r="7" fill={gold} />
      <circle cx="58" cy="20" r="2.4" fill="#fff" opacity=".5" />
      <g {...anim('da-swing-s', 0, { transformOrigin: '60px 28px' })}>
        <path d="M14 36 Q60 24 106 36" stroke={gold} strokeWidth="4" fill="none" strokeLinecap="round" />
        {[18, 102].map(x => (
          <g key={x}>
            <path d={`M${x} 38 L${x - 12} 78 M${x} 38 L${x + 12} 78`} stroke={goldD} strokeWidth="1.4" />
            <path d={`M${x - 16} 78 L${x + 16} 78 Q${x + 14} 90 ${x} 90 Q${x - 14} 90 ${x - 16} 78Z`} fill={gold} />
            <path d={`M${x - 16} 78 L${x} 78 L${x} 90 Q${x - 14} 90 ${x - 16} 78Z`} fill="#fff" opacity=".22" />
          </g>
        ))}
      </g>
    </svg>
  )
}

/** Закрытая книга с золотым гербом и лавровым венком — «Конституция». */
export function ConstBook(_: PieceProps) {
  return (
    <svg viewBox="0 0 112 120" aria-hidden="true">
      <ellipse cx="56" cy="117" rx="42" ry="3.4" fill="#000" opacity=".2" />
      <rect x="22" y="20" width="68" height="94" rx="5" fill="#1F3A5F" />
      <rect x="22" y="20" width="68" height="94" rx="5" fill="#000" opacity=".12" />
      <rect x="22" y="20" width="9" height="94" rx="4" fill="#2F5A8E" />
      <rect x="90" y="24" width="4" height="86" rx="1.6" fill="#F6EEDC" />
      <path d="M92 28 V108 M94 26 V110" stroke="#D9CBB0" strokeWidth=".8" />
      <g>
        {Array.from({ length: 7 }, (_, i) => {
          const t = i / 6
          return (
            <g key={i}>
              <path d={leafD(40 + Math.sin(t * 1.4) * 4 + 0, 88 - t * 38, -150 + t * 40, 11, 3.2)} fill="#C9962E" />
              <path d={leafD(80 - Math.sin(t * 1.4) * 4, 88 - t * 38, -30 - t * 40, 11, 3.2)} fill="#E0B450" />
            </g>
          )
        })}
      </g>
      <circle cx="60" cy="64" r="15" fill="#E0A82E" />
      <circle cx="60" cy="64" r="11.6" fill="#1F3A5F" />
      <path d={star(60, 64, 8.4, 3.4)} fill="#F2C95C" {...anim('da-twinkle-s')} />
      <path d="M40 98 H80" stroke="#E0A82E" strokeWidth="2" strokeLinecap="round" />
      <path d="M46 104 H74" stroke="#E0A82E" strokeWidth="1.2" strokeLinecap="round" opacity=".7" />
    </svg>
  )
}
