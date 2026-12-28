import { C, anim, star, tierPath, type PieceProps } from './util'

/** Наряженная ёлка: гирлянда, шары, мигающие огоньки, звезда с мягким сиянием. */
export function XmasTree(_: PieceProps) {
  const g = '#1E7B50'
  const baubles: Array<[number, number, string]> = [
    [62, 52, '#E04B4B'], [88, 58, '#F2C14E'], [52, 94, '#4C8DE0'], [95, 96, '#E04B4B'], [74, 104, '#F2C14E'],
    [40, 140, '#F2C14E'], [66, 146, '#E04B4B'], [96, 142, '#4C8DE0'], [118, 152, '#F2C14E'], [30, 166, '#E04B4B'], [82, 168, '#4C8DE0'],
  ]
  const lights: Array<[number, number, string]> = [
    [70, 34, '#FFE08A'], [80, 72, '#FF9E9E'], [58, 76, '#A8E0FF'], [104, 112, '#FFE08A'], [46, 118, '#FF9E9E'],
    [78, 124, '#A8E0FF'], [112, 168, '#FFE08A'], [54, 160, '#A8E0FF'], [100, 160, '#FF9E9E'], [24, 176, '#FFE08A'],
  ]
  return (
    <svg viewBox="0 -14 150 220" aria-hidden="true">
      <ellipse cx="75" cy="203" rx="50" ry="5" fill="#1B2A3A" opacity=".18" />
      <g {...anim('da-sway')}>
        {[[16, 30, 76, 4], [50, 44, 128, 5], [90, 58, 182, 6]].map(([ay, hw, by, sp], i) => (
          <g key={i}>
            <path d={tierPath(75, ay, hw, by, sp, 8)} fill={g} />
            <path d={`M75 ${ay} L${75 - hw} ${by} L75 ${by + 5} Z`} fill="#fff" opacity=".1" />
            <path d={`M75 ${ay} L${75 + hw} ${by} L75 ${by + 5} Z`} fill="#000" opacity=".18" />
          </g>
        ))}
        {/* золотая гирлянда */}
        <g fill="none" stroke={C.gold} strokeWidth="2.6" strokeLinecap="round">
          <path d="M52 64 Q75 82 98 64" />
          <path d="M40 110 Q75 134 110 110" />
          <path d="M26 160 Q75 190 124 160" />
        </g>
        {baubles.map(([x, y, c], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="5.4" fill={c} />
            <circle cx={x} cy={y} r="5.4" fill="#000" opacity=".12" />
            <circle cx={x - 1.4} cy={y - 1.6} r="3.8" fill={c} />
            <circle cx={x - 2} cy={y - 2.4} r="1.3" fill="#fff" opacity=".75" />
            <rect x={x - 1.4} y={y - 7.4} width="2.8" height="2.4" rx=".8" fill={C.goldDeep} />
          </g>
        ))}
        {lights.map(([x, y, c], i) => (
          <circle key={i} cx={x} cy={y} r="2.7" fill={c} {...anim(i % 2 ? 'da-twinkle' : 'da-twinkle-s', -i * 0.37)} />
        ))}
      </g>
      {/* звезда */}
      <circle cx="75" cy="12" r="19" fill="#FFE08A" opacity=".38" {...anim('da-pulse')} />
      <path d={star(75, 12, 12, 5.2)} fill={C.gold} />
      <path d={star(75, 12, 12, 5.2)} fill="#fff" opacity=".28" transform="translate(-1.2 -1.2) scale(.96)" />
      {/* кадка */}
      <path d="M50 178 L100 178 L95 204 L55 204 Z" fill="#B83A3A" />
      <path d="M50 178 L100 178 L99 184 L51 184 Z" fill={C.gold} />
      <path d="M75 178 L100 178 L95 204 L75 204 Z" fill="#000" opacity=".15" />
    </svg>
  )
}

/**
 * Олень — оригинальный рисунок (не «красноносый»): пятнистая шерсть, рога,
 * вязаный шарф, колокольчик. Голова с рогами слегка кивает, шарф колышется.
 */
export function Reindeer({ scarf = '#C73A3A' }: PieceProps) {
  const fur = '#B9825A', furD = '#946445', furL = '#D6A87F', belly = '#EBD7BE', horn = '#6E4E36', hornL = '#94725A'
  return (
    <svg viewBox="0 0 176 168" aria-hidden="true">
      <ellipse cx="86" cy="164" rx="62" ry="5" fill="#1B2A3A" opacity=".18" />
      <g transform="translate(0 16)">
        {/* дальние ноги */}
        <path d="M112 90 L121 90 L120 140 L112 140 Z" fill={furD} />
        <rect x="111.4" y="139" width="10" height="7.5" rx="2" fill="#3A2A22" />
        <path d="M50 88 Q47 110 56 122 L54 140 L62 140 L66 120 Q68 106 66 88 Z" fill={furD} />
        <rect x="53" y="139" width="10" height="7.5" rx="2" fill="#3A2A22" />
        {/* хвост */}
        <path d="M38 68 Q27 64 29 76 Q34 80 40 77 Z" fill={belly} />
        {/* туловище */}
        <path d="M36 76 Q34 58 60 56 L100 56 Q121 58 121 78 Q121 99 100 101 L60 101 Q36 99 36 76 Z" fill={fur} />
        <path d="M44 90 Q78 110 114 90 Q115 99 100 101 L60 101 Q46 99 44 90 Z" fill={belly} />
        <path d="M36 76 Q34 58 60 56 L100 56 Q86 60 70 62 Q46 66 40 84 Q36 82 36 76 Z" fill={furL} opacity=".55" />
        {[[58, 68], [70, 63], [84, 69], [98, 64], [64, 80], [92, 80]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2" fill="#F5E8D2" opacity=".85" />
        ))}
        {/* ближние ноги */}
        <path d="M100 92 L110 92 L109 140 L101 140 Z" fill={fur} />
        <rect x="99.6" y="139" width="11" height="8" rx="2" fill="#3A2A22" />
        <path d="M38 90 Q34 112 44 124 L42 140 L50 140 L54 122 Q57 106 55 90 Z" fill={fur} />
        <rect x="41" y="139" width="11" height="8" rx="2" fill="#3A2A22" />
        {/* шея и голова */}
        <g {...anim('da-nod')}>
          <path d="M96 66 Q108 40 122 28 L144 40 Q130 62 120 88 Q106 88 96 80 Z" fill={fur} />
          <path d="M96 66 Q108 40 122 28 L130 33 Q114 50 108 74 Z" fill={furL} opacity=".5" />
          {/* дальний рог */}
          <g stroke={hornL} strokeWidth="3" strokeLinecap="round" fill="none">
            <path d="M139 20 Q144 4 136 -6" />
            <path d="M141 9 Q148 6 151 0" />
            <path d="M138 0 Q142 -6 140 -13" />
          </g>
          <path d="M121 24 Q128 12 144 16 Q154 20 162 35 Q165 42 157 45 Q150 47 141 44 Q131 40 126 38 Z" fill={fur} />
          <path d="M121 24 Q128 12 144 16 Q136 20 130 30 Q124 34 122 30 Z" fill={furL} opacity=".5" />
          <path d="M148 40 Q158 44 164 38" stroke={furD} strokeWidth="1.2" fill="none" opacity=".5" />
          <ellipse cx="160.5" cy="38" rx="3.4" ry="2.8" fill="#2A1F1A" />
          <circle cx="141" cy="27" r="2.1" fill="#2A1F1A" />
          <circle cx="141.6" cy="26.3" r=".7" fill="#fff" />
          {/* ухо */}
          <path d="M127 22 Q112 12 108 23 Q118 31 129 28 Z" fill={furD} />
          <path d="M125 23 Q115 17 112 23 Q119 27 126 26 Z" fill="#E7B8A6" opacity=".8" />
          {/* ближний рог */}
          <g stroke={horn} strokeWidth="3.6" strokeLinecap="round" fill="none">
            <path d="M131 17 Q127 0 114 -9" />
            <path d="M127 6 Q118 3 112 8" />
            <path d="M124 -2 Q120 -10 113 -13" />
            <path d="M121 -5 Q128 -9 129 -15" />
          </g>
        </g>
        {/* шарф */}
        <path d="M100 58 Q118 66 130 50 L137 61 Q120 78 98 70 Z" fill={scarf} />
        <path d="M100 58 Q118 66 130 50 L132 54 Q118 70 100 63 Z" fill="#fff" opacity=".2" />
        <path d="M107 61 L110 71 M114 63 L117 73 M121 61 L124 70 M128 56 L131 65" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".9" />
        <g {...anim('da-tail', -1.2, { transformOrigin: '40% 0%' })}>
          <path d="M108 70 L103 100 L114 102 L119 73 Z" fill={scarf} />
          <path d="M105 82 L116 84 M104 90 L115 92" stroke="#fff" strokeWidth="2.4" opacity=".9" />
          <path d="M103 100 L114 102 L113.4 106 L102.4 104 Z" fill="#fff" opacity=".9" />
        </g>
        <circle cx="116" cy="71" r="3.4" fill={C.gold} />
        <circle cx="115.2" cy="70.2" r="1.1" fill="#fff" opacity=".7" />
      </g>
    </svg>
  )
}

function Box({ x, y, s, body, ribbon, lid }: { x: number; y: number; s: number; body: string; ribbon: string; lid?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="8" y="30" width="64" height="44" rx="4" fill={body} />
      <rect x="40" y="30" width="32" height="44" rx="4" fill="#000" opacity=".12" />
      <rect x="3" y="19" width="74" height="15" rx="3.5" fill={lid ?? body} />
      <rect x="3" y="19" width="74" height="15" rx="3.5" fill="#fff" opacity=".12" />
      <rect x="34" y="19" width="12" height="55" fill={ribbon} />
      <rect x="40" y="19" width="6" height="55" fill="#000" opacity=".12" />
      <path d="M40 19 Q16 -6 15 11 Q16 22 40 19 Z" fill={ribbon} />
      <path d="M40 19 Q64 -6 65 11 Q64 22 40 19 Z" fill={ribbon} />
      <path d="M40 19 Q64 -6 65 11 Q64 22 40 19 Z" fill="#000" opacity=".14" />
      <circle cx="40" cy="19" r="4.6" fill={ribbon} />
      <circle cx="39" cy="18" r="2" fill="#fff" opacity=".35" />
    </g>
  )
}

export function GiftBox({ body = '#C73A3A', ribbon = '#F2C14E' }: PieceProps) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true">
      <ellipse cx="40" cy="77" rx="32" ry="3.4" fill="#1B2A3A" opacity=".16" />
      <Box x={0} y={2} s={1} body={body} ribbon={ribbon} />
    </svg>
  )
}

export function GiftStack(_: PieceProps) {
  return (
    <svg viewBox="0 0 150 124" aria-hidden="true">
      <ellipse cx="74" cy="121" rx="62" ry="4.4" fill="#1B2A3A" opacity=".16" />
      {/* Зелёная — первой (она позади): стоит прямо на крышке синей, бант синей торчит перед ней. */}
      <Box x={32} y={5} s={0.8} body="#2F9E6A" ribbon="#FFD76B" lid="#2F9E6A" />
      <Box x={0} y={44} s={1.06} body="#2F6FB0" ribbon="#F4F8FC" />
      <Box x={72} y={55} s={0.9} body="#C73A3A" ribbon="#F2C14E" />
    </svg>
  )
}
