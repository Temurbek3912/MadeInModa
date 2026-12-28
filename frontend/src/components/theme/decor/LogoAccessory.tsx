import type { CSSProperties } from 'react'
import type { LogoAccessory as Kind } from '@/lib/decor/types'

/**
 * Шапка/головной убор на логотипе «MADE IN MODA» — фирменная деталь: магазин
 * одежды, поэтому сезон «надевает» на свой логотип головной убор. Лежит над
 * буквой «M»; на ссылку не влияет (pointer-events: none). Числа в SPECS — для масштаба
 * 17.5px (в шапке `.logo-link` сейчас 14px, убор уменьшается пропорционально — это `em`).
 */
interface Spec { w: number; h: number; left: number; top: number; rot: number; art: () => React.ReactElement }

const SPECS: Partial<Record<Kind, Spec>> = {
  santaHat: {
    w: 30, h: 26, left: -9, top: -17, rot: -10,
    art: () => (
      <svg viewBox="0 0 60 52" aria-hidden="true">
        <path d="M6 40 Q4 14 28 8 Q44 5 54 22 Q46 12 38 16 Q30 20 32 40 Z" fill="#D2403F" />
        <path d="M6 40 Q4 14 28 8 Q34 7 39 9 Q16 16 15 40 Z" fill="#fff" opacity=".2" />
        <path d="M32 40 Q30 20 38 16 Q46 12 54 22 Q50 34 32 40 Z" fill="#000" opacity=".16" />
        <rect x="2" y="35" width="56" height="14" rx="7" fill="#fff" />
        <rect x="2" y="43" width="56" height="6" rx="3" fill="#DCE4EC" />
        <circle cx="54" cy="22" r="8" fill="#fff" />
        <circle cx="56" cy="24" r="5" fill="#DCE4EC" />
      </svg>
    ),
  },
  beanie: {
    w: 28, h: 24, left: -8, top: -16, rot: -8,
    art: () => (
      <svg viewBox="0 0 56 50" aria-hidden="true">
        <path d="M5 38 Q3 12 28 10 Q53 12 51 38 Z" fill="#3F7DBA" />
        <path d="M5 38 Q3 12 28 10 Q18 18 16 38 Z" fill="#fff" opacity=".16" />
        <path d="M34 38 Q36 20 28 10 Q53 12 51 38 Z" fill="#000" opacity=".15" />
        <path d="M14 16 L16 38 M24 11 L25 38 M34 11 L33 38 M43 16 L41 38" stroke="#fff" strokeWidth="1.6" opacity=".3" />
        <rect x="2" y="34" width="52" height="13" rx="5" fill="#F4F8FC" />
        <path d="M9 34 V47 M16 34 V47 M23 34 V47 M30 34 V47 M37 34 V47 M44 34 V47 M50 34 V47" stroke="#C5D6E6" strokeWidth="1.6" />
        <circle cx="28" cy="8" r="7" fill="#F4F8FC" />
        <circle cx="30" cy="10" r="4.2" fill="#D3E2F0" />
      </svg>
    ),
  },

  flowerCrown: {
    w: 60, h: 20, left: -7, top: -13, rot: -3,
    art: () => (
      <svg viewBox="0 0 120 40" aria-hidden="true">
        <path d="M4 30 Q60 -2 116 30" stroke="#5FAE48" strokeWidth="3.6" fill="none" strokeLinecap="round" />
        {[[14, 24], [34, 14], [60, 9], [86, 14], [106, 24]].map(([x, y], i) => (
          <g key={i}>
            {[0, 72, 144, 216, 288].map(a => (
              <ellipse key={a} cx={x} cy={y - 4.4} rx="3.4" ry="4.8" fill={['#F7B9CB', '#FFFFFF', '#F2A0B8', '#FFFFFF', '#F7B9CB'][i]} transform={`rotate(${a} ${x} ${y})`} />
            ))}
            <circle cx={x} cy={y} r="2.4" fill="#FFD76B" />
          </g>
        ))}
        {[[24, 20], [48, 10], [74, 10], [96, 20]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q5 -8 9 -2 q-4 6 -9 2Z`} fill="#6DBA52" />)}
      </svg>
    ),
  },
  strawHat: {
    w: 36, h: 22, left: -11, top: -14, rot: -9,
    art: () => (
      <svg viewBox="0 0 72 44" aria-hidden="true">
        <ellipse cx="36" cy="32" rx="34" ry="9" fill="#D9AE5A" />
        <ellipse cx="36" cy="30" rx="34" ry="8" fill="#E8C478" />
        <path d="M16 30 Q14 8 36 6 Q58 8 56 30 Q36 38 16 30Z" fill="#E8C478" />
        <path d="M16 30 Q14 8 36 6 Q24 12 24 34 Q18 33 16 30Z" fill="#fff" opacity=".2" />
        <path d="M36 6 Q58 8 56 30 Q50 33 44 34 Q48 12 36 6Z" fill="#000" opacity=".1" />
        <path d="M16 28 Q36 36 56 28 L56 22 Q36 30 16 22Z" fill="#E0505A" />
        <path d="M4 32 Q36 40 68 32" stroke="#C99A44" strokeWidth="1.2" fill="none" />
        <path d="M22 14 q14 -6 28 0 M20 20 q16 -6 32 0" stroke="#C99A44" strokeWidth="1" fill="none" opacity=".7" />
      </svg>
    ),
  },
  beret: {
    w: 34, h: 20, left: -10, top: -12, rot: -12,
    art: () => (
      <svg viewBox="0 0 68 40" aria-hidden="true">
        <path d="M6 30 Q4 8 34 6 Q64 8 62 28 Q56 36 34 36 Q12 36 6 30Z" fill="#9A3A22" />
        <path d="M6 30 Q4 8 34 6 Q18 14 16 34 Q8 34 6 30Z" fill="#fff" opacity=".16" />
        <path d="M44 8 Q62 12 62 28 Q58 34 48 35 Q56 20 44 8Z" fill="#000" opacity=".16" />
        <path d="M10 30 Q34 40 58 28" stroke="#6E2616" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="31" y="1" width="6" height="7" rx="2.6" fill="#6E2616" />
      </svg>
    ),
  },
  bow: {
    w: 32, h: 24, left: -9, top: -14, rot: -14,
    art: () => (
      <svg viewBox="0 0 64 48" aria-hidden="true">
        <path d="M32 24 Q6 2 4 20 Q4 40 32 28Z" fill="#EF6A8F" />
        <path d="M32 24 Q58 2 60 20 Q60 40 32 28Z" fill="#E0507A" />
        <path d="M32 24 Q6 2 4 20 Q8 12 22 18Z" fill="#fff" opacity=".22" />
        <path d="M30 28 L20 46 L27 43 L31 47Z M34 28 L44 46 L37 43 L33 47Z" fill="#E0507A" />
        <circle cx="32" cy="26" r="6.4" fill="#EF6A8F" />
        <circle cx="30" cy="24" r="2.4" fill="#fff" opacity=".4" />
      </svg>
    ),
  },
  doppi: {
    w: 32, h: 24, left: -9, top: -15, rot: -6,
    art: () => (
      <svg viewBox="0 0 64 48" aria-hidden="true">
        <path d="M8 36 L12 12 Q32 4 52 12 L56 36 Z" fill="#1A1C22" />
        <path d="M8 36 L12 12 Q20 8 28 7 Q18 16 18 36Z" fill="#fff" opacity=".1" />
        <path d="M44 9 Q52 11 52 12 L56 36 L46 36 Q50 20 44 9Z" fill="#000" opacity=".3" />
        <rect x="6" y="34" width="52" height="10" rx="3" fill="#2A2D36" />
        <rect x="6" y="34" width="52" height="3.4" rx="1.6" fill="#fff" opacity=".12" />
        {[[22, 22, -22], [32, 18, 0], [42, 22, 22]].map(([x, y, r], i) => (
          <path key={i} d="M0 8 Q-5 0 0 -8 Q5 0 0 8Z" fill="#fff" transform={`translate(${x} ${y}) rotate(${r}) scale(.9)`} />
        ))}
        {[16, 24, 32, 40, 48].map(x => <circle key={x} cx={x} cy="39.4" r="1.7" fill="#fff" />)}
      </svg>
    ),
  },
  ribbon: {
    w: 28, h: 30, left: -7, top: -17, rot: -6,
    art: () => (
      <svg viewBox="0 0 56 60" aria-hidden="true">
        <path d="M18 30 L8 56 L18 51 L22 58 L28 34Z M38 30 L48 56 L38 51 L34 58 L28 34Z" fill="#1A1C22" />
        <circle cx="26" cy="20" r="8" fill="#C8342B" />
        <circle cx="38" cy="22" r="8" fill="#B52B24" />
        <circle cx="30" cy="11" r="8" fill="#D7433A" />
        <circle cx="21" cy="24" r="6" fill="#B52B24" />
        <circle cx="29" cy="20" r="6" fill="#C8342B" />
        <circle cx="29" cy="20" r="3" fill="#2B2118" />
      </svg>
    ),
  },
  crescent: {
    w: 24, h: 30, left: -5, top: -18, rot: -4,
    art: () => (
      <svg viewBox="0 0 48 60" aria-hidden="true">
        <path d="M24 2 V14" stroke="#C9A24A" strokeWidth="1.6" />
        <path d="M32 18 A15 15 0 1 0 32 46 A12 12 0 1 1 32 18Z" fill="#F2C95C" />
        <path d="M32 18 A15 15 0 1 0 32 46 A12 12 0 1 1 32 18Z" fill="#fff" opacity=".22" transform="translate(-1.6 -1.2)" />
        <path d="M37 28 l1.9 4 4.3.5 -3.2 2.9 .9 4.2 -3.9 -2.2 -3.9 2.2 .9 -4.2 -3.2 -2.9 4.3 -.5z" fill="#F2C95C" />
      </svg>
    ),
  },
  flag: {
    w: 28, h: 30, left: -3, top: -20, rot: 0,
    art: () => (
      <svg viewBox="0 0 56 60" aria-hidden="true">
        <rect x="8" y="4" width="2.6" height="54" rx="1.2" fill="#C9CFD6" />
        <circle cx="9.3" cy="3.4" r="2.6" fill="#E8B93F" />
        <path d="M10.6 6 Q22 2 32 7 T54 8 L54 14.4 Q42 18 32 14 T10.6 14Z" fill="#0099B5" />
        <path d="M10.6 14 Q22 10 32 15 T54 16 L54 17 Q42 21 32 17 T10.6 15Z" fill="#CE1126" />
        <path d="M10.6 15 Q22 11 32 16 T54 17 L54 25 Q42 29 32 25 T10.6 23Z" fill="#fff" />
        <path d="M10.6 23 Q22 19 32 24 T54 25 L54 26 Q42 30 32 26 T10.6 24Z" fill="#CE1126" />
        <path d="M10.6 24 Q22 20 32 25 T54 26 L54 32.4 Q42 36 32 32 T10.6 30.4Z" fill="#1EB53A" />
        <path d="M17 7 A3.6 3.6 0 1 0 17 13 A2.8 2.8 0 1 1 17 7Z" fill="#fff" />
      </svg>
    ),
  },
  laurel: {
    w: 44, h: 18, left: -9, top: -12, rot: -4,
    art: () => (
      <svg viewBox="0 0 88 36" aria-hidden="true">
        <path d="M4 30 Q44 -8 84 30" stroke="#8E7A2E" strokeWidth="2" fill="none" />
        {Array.from({ length: 9 }, (_, i) => {
          const t = (i + 0.5) / 9
          const x = 4 + 80 * t
          const y = 30 - Math.sin(Math.PI * t) * 24
          return (
            <g key={i}>
              <path d={`M${x} ${y} q-3 -9 3 -12 q4 7 -3 12Z`} fill={i % 2 ? '#C9962E' : '#E0B450'} />
              <path d={`M${x} ${y} q3 9 -3 12 q-4 -7 3 -12Z`} fill={i % 2 ? '#E0B450' : '#C9962E'} />
            </g>
          )
        })}
        <circle cx="44" cy="8" r="3.4" fill="#C73A3A" />
      </svg>
    ),
  },
  gradCap: {
    w: 36, h: 24, left: -11, top: -15, rot: -8,
    art: () => (
      <svg viewBox="0 0 72 48" aria-hidden="true">
        <path d="M18 24 L18 34 Q36 44 54 34 L54 24Z" fill="#232733" />
        <path d="M18 24 L18 34 Q26 38 32 39 Q24 34 24 24Z" fill="#fff" opacity=".12" />
        <path d="M36 4 L68 18 L36 32 L4 18Z" fill="#2E3340" />
        <path d="M36 4 L68 18 L36 32Z" fill="#000" opacity=".2" />
        <path d="M36 4 L4 18 L36 18Z" fill="#fff" opacity=".1" />
        <path d="M36 18 L62 22 L62 38" stroke="#E0A82E" strokeWidth="1.8" fill="none" />
        <path d="M59 38 h6 l1.4 8 h-8.8z" fill="#E0A82E" />
        <circle cx="36" cy="18" r="2.4" fill="#E0A82E" />
      </svg>
    ),
  },
  partyHat: {
    w: 26, h: 32, left: -4, top: -23, rot: 14,
    art: () => (
      <svg viewBox="0 0 52 64" aria-hidden="true">
        <path d="M26 6 L46 58 L6 58Z" fill="#FF5C8A" />
        <path d="M26 6 L6 58 L16 58 L26 22Z" fill="#fff" opacity=".18" />
        <path d="M26 6 L46 58 L38 58 L26 22Z" fill="#000" opacity=".14" />
        <path d="M17 34 L35 34 L38 42 L14 42Z" fill="#FFC93C" />
        <path d="M12 48 L40 48 L42 54 L10 54Z" fill="#3FB6A8" />
        {[[26, 28], [22, 48], [31, 52]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill="#fff" opacity=".9" />)}
        <rect x="4" y="56" width="44" height="6" rx="3" fill="#FFC93C" />
        <circle cx="26" cy="6" r="6" fill="#FFC93C" />
        <circle cx="24" cy="4.4" r="2" fill="#fff" opacity=".6" />
      </svg>
    ),
  },
}

export function LogoDecor({ kind }: { kind: Kind }) {
  const s = SPECS[kind]
  if (!s) return null
  // Размеры в `em`: шрифт задаёт ссылка-логотип (`.logo-link`, 17.5px на широком экране,
  // меньше на узком), поэтому убор уменьшается вместе со словом и не закрывает больше
  // букв, чем на компьютере. 17.5 — базовый размер, в котором заданы числа в SPECS.
  const em = (n: number) => `${+(n / 17.5).toFixed(4)}em`
  // 27.10.2026: при исходных числах убор закрывал верхнюю половину буквы «M» (замер по
  // скриншотам 390px: колпак, бант, берет «съедали» верх буквы, название читалось как
  // «ʌADE»). Теперь убор на 20% меньше (с тем же центром) и нижний край поднят на 5px —
  // кромка убора лишь касается линии заглавных, буква видна целиком. Верхний край остаётся
  // там же (выше шапки на ту же высоту), поэтому на бегущую строку над шапкой убор
  // налезает не больше, чем раньше. (07.11.2026: строки над шапкой больше нет; убор выступает
  // над шапкой до 7px — для него в `Header.tsx` оставлена распорка 8px над шапкой, см. changelog/2026-11-07c.)
  const K = 0.8
  const LIFT = 5
  // 06.11.2026: логотип стал картинкой. Заглавные буквы слова начинаются не у верха блока (как у текста,
  // ≈4px от верха строки при 17.5px), а ниже: верх занимает ручка сумки «IN». По файлу `logo-wordmark.svg`
  // (viewBox 332×85, ширина 8.686em → 152×39px при 17.5px) верх заглавных — на 27.6% высоты, то есть ≈10.7px
  // (в em это 0.611em — не зависит от реального размера шрифта ссылки).
  // Все числа в SPECS подобраны под «кромка убора на 4px ниже верха блока» → сдвигаем весь убор на разницу.
  const CAP_SHIFT = 10.7 - 4
  const w = s.w * K
  const h = s.h * K
  const left = s.left + (s.w - w) / 2
  const top = s.top + (s.h - h) - LIFT + CAP_SHIFT
  const style: CSSProperties = { left: em(left), top: em(top), width: em(w), height: em(h), transform: `rotate(${s.rot}deg)` }
  return (
    <span className="da-logo-acc" style={style} aria-hidden="true">
      {s.art()}
    </span>
  )
}
