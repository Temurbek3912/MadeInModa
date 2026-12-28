import { C, anim, snowCap, tierPath, type PieceProps } from './util'

/** Заснеженная ель. Земля — низ рисунка (y=176). */
export function Fir({ lights }: PieceProps) {
  const g = '#1F6148'
  const tiers: Array<[number, number, number, number]> = [
    [4, 28, 62, 4], // apexY, halfW, baseY, spikes
    [38, 40, 108, 5],
    [72, 53, 154, 6],
  ]
  return (
    <svg viewBox="0 0 120 180" aria-hidden="true">
      <ellipse cx="60" cy="176" rx="44" ry="4.5" fill="#1B2A3A" opacity=".16" />
      <rect x="53" y="150" width="14" height="26" rx="2" fill={C.wood} />
      <g {...anim('da-sway')}>
        {tiers.map(([ay, hw, by, sp], i) => (
          <g key={i}>
            <path d={tierPath(60, ay, hw, by, sp)} fill={g} />
            <path d={`M60 ${ay} L${60 - hw} ${by} L60 ${by + 4} Z`} fill="#fff" opacity=".09" />
            <path d={`M60 ${ay} L${60 + hw} ${by} L60 ${by + 4} Z`} fill="#000" opacity=".17" />
            <path d={snowCap(60, ay, hw, by, 0.36)} fill={C.snow} />
            {/* снег, лежащий на кончиках лап */}
            {Array.from({ length: sp }, (_, k) => {
              const step = (hw * 2) / sp
              const x = 60 + hw - step * (k + 0.5)
              return <ellipse key={k} cx={x} cy={by + 1.6} rx={step * 0.28} ry="2.2" fill={C.snow} opacity=".92" />
            })}
          </g>
        ))}
        {lights && (
          <g>
            {[[44, 100, '#FFD66B'], [78, 96, '#FF8F8F'], [60, 134, '#9BD7FF'], [38, 140, '#FFD66B'], [88, 142, '#B7F0A8']].map(([x, y, c], i) => (
              <circle key={i} cx={x as number} cy={y as number} r="3" fill={c as string} {...anim('da-twinkle', -i * 0.5)} />
            ))}
          </g>
        )}
      </g>
      <path d="M10 177 Q34 167 60 171 Q86 167 110 177 Z" fill={C.snow} />
      <path d="M10 177 Q34 172 60 175 Q86 172 110 177 Z" fill={C.snowShade} opacity=".7" />
    </svg>
  )
}

/** Круглая «шапка» ели — маленькая, для заднего плана. */
export function FirSmall(p: PieceProps) {
  return <Fir {...p} />
}

type Hat = 'none' | 'santa' | 'beanie'

/** Снеговик. `hat`: none | santa | beanie. `scarf` — цвет шарфа. */
export function Snowman({ hat = 'none', scarf = '#C73A3A' }: PieceProps) {
  const coal = '#2A2430'
  return (
    <svg viewBox="0 0 100 134" aria-hidden="true">
      <ellipse cx="50" cy="130" rx="38" ry="4.5" fill="#1B2A3A" opacity=".16" />
      <g {...anim('da-sway-s', -1)}>
        {/* руки-веточки */}
        <g stroke="#5B3A29" strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M30 70 L7 54 M13 58 L8 48 M16 61 L5 58" />
          <path d="M70 70 L93 54 M87 58 L92 48 M84 61 L95 58" />
        </g>
        {/* три шара: тёмный ободок снизу-справа, светлая «крышка» сверху-слева */}
        <circle cx="50" cy="98" r="31" fill={C.snowDeep} />
        <circle cx="48" cy="96" r="29" fill={C.snowShade} />
        <circle cx="46" cy="94" r="26" fill={C.snow} />
        <circle cx="50" cy="62" r="22" fill={C.snowDeep} />
        <circle cx="48.5" cy="60.5" r="20.5" fill={C.snowShade} />
        <circle cx="47" cy="59" r="18.5" fill={C.snow} />
        <circle cx="50" cy="33" r="16.5" fill={C.snowDeep} />
        <circle cx="48.8" cy="31.8" r="15.3" fill={C.snowShade} />
        <circle cx="47.6" cy="30.6" r="13.8" fill={C.snow} />
        {/* шарф */}
        <path d="M33.5 46.5 Q50 55 66.5 46.5 L67.5 53 Q50 62 32.5 53 Z" fill={scarf} />
        <path d="M33.5 46.5 Q50 55 66.5 46.5 L66.8 49 Q50 58 33.2 49 Z" fill="#fff" opacity=".18" />
        <path d="M58 54 L65 76 L56 78 L52 58 Z" fill={scarf} />
        <path d="M58 54 L65 76 L62 77 L56 57 Z" fill="#000" opacity=".16" />
        {/* лицо */}
        <circle cx="43.5" cy="29" r="2" fill={coal} />
        <circle cx="55.5" cy="29" r="2" fill={coal} />
        <path d="M49.5 33 L65 36.5 L49.5 38.5 Z" fill="#F28C28" />
        <path d="M49.5 33 L65 36.5 L49.5 35.6 Z" fill="#fff" opacity=".28" />
        {[[40.5, 41.5], [44, 43.4], [48.5, 44.2], [53, 43.6], [57, 41.8]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.1" fill={coal} />
        ))}
        <circle cx="38" cy="36" r="2.8" fill="#F29BA3" opacity=".5" />
        {/* пуговицы */}
        <circle cx="50" cy="70" r="2.2" fill={coal} />
        <circle cx="50" cy="82" r="2.4" fill={coal} />
        <circle cx="50" cy="95" r="2.6" fill={coal} />
        <circle cx="50" cy="108" r="2.6" fill={coal} />
        {hat === 'santa' && <SantaOnHead />}
        {hat === 'beanie' && <BeanieOnHead />}
      </g>
    </svg>
  )
}

function SantaOnHead() {
  return (
    <g transform="translate(50 19) rotate(-9)">
      <path d="M-17 2 Q-14 -22 6 -26 Q18 -26 24 -12 Q22 -18 14 -17 Q4 -16 6 2 Z" fill="#fff" opacity="0" />
      <path d="M-16 1 Q-14 -20 4 -25 Q16 -27 23 -14 Q20 -19 12 -18 Q2 -16 6 1 Z" fill="#C73A3A" />
      <path d="M-16 1 Q-14 -20 4 -25 Q8 -25.6 11 -24.6 Q-5 -18 -6 1 Z" fill="#fff" opacity=".16" />
      <path d="M6 1 Q2 -16 12 -18 Q20 -19 23 -14 Q20 -4 6 1 Z" fill="#000" opacity=".16" />
      <rect x="-19" y="-3" width="40" height="8.5" rx="4.2" fill="#fff" />
      <rect x="-19" y="1.6" width="40" height="3.9" rx="2" fill="#D9E2EC" />
      <circle cx="24" cy="-14" r="5.2" fill="#fff" />
      <circle cx="25.4" cy="-12.8" r="3.2" fill="#D9E2EC" opacity=".9" />
    </g>
  )
}

function BeanieOnHead() {
  return (
    <g transform="translate(50 21) rotate(5)">
      <path d="M-15.5 1 Q-16 -19 0 -20.5 Q16 -19 15.5 1 Z" fill="#3E7BB6" />
      <path d="M-15.5 1 Q-16 -19 0 -20.5 Q-4 -12 -5 1 Z" fill="#fff" opacity=".16" />
      <path d="M5 1 Q5 -14 0 -20.5 Q16 -19 15.5 1 Z" fill="#000" opacity=".14" />
      <path d="M-8 -17 L-6 1 M0 -19.5 L0 1 M8 -17 L6 1" stroke="#fff" strokeWidth="1" opacity=".28" />
      <rect x="-17.5" y="-3" width="35" height="8.5" rx="3.5" fill="#F4F8FC" />
      <path d="M-14 -3 L-14 5.5 M-8 -3 L-8 5.5 M-2 -3 L-2 5.5 M4 -3 L4 5.5 M10 -3 L10 5.5 M16 -3 L16 5.5" stroke="#C5D6E6" strokeWidth="1.2" />
      <circle cx="0" cy="-22.5" r="5" fill="#F4F8FC" />
      <circle cx="1.2" cy="-21.3" r="3" fill="#D3E2F0" />
    </g>
  )
}
