/**
 * Оформление сайта: наборы декора (ёлка, олени, снеговик, шапка Санты и т.д.).
 *
 * 25.10.2026 — по просьбе владельца: «добавь части декора — оленей, ёлку,
 * снежного человека, новогодний колпак и т.д. в новогодний праздник и так на
 * все праздники и сезонные оформления». Этот файл — только ТИПЫ; сами наборы
 * лежат в `kits.ts`, рисунки — в `components/theme/decor/pieces/`.
 *
 * Идея: у каждого сезона и каждого из девяти праздников есть НАБОР — несколько
 * иллюстраций, расставленных по трём горизонтальным краям, которые у сайта и
 * так есть: нижний край шапки (гирлянда), «пол» первого экрана (диорама) и
 * верхний край подвала (вторая диорама). Центр первого экрана остаётся
 * свободным — там фото.
 */

export type KitId =
  // сезоны
  | 'winter' | 'spring' | 'summer' | 'autumn'
  // праздники
  | 'new_year' | 'womens_day' | 'navruz' | 'memorial_day'
  | 'roza_hayit' | 'qurbon_hayit' | 'independence_day'
  | 'teachers_day' | 'constitution_day'
  // запасной набор для праздника, который владелец когда-то завёл сам
  | 'celebration'

export type GroundKind =
  | 'snow' | 'meadow' | 'gold' | 'leaves' | 'garden' | 'sprouts'
  | 'dusk' | 'lawn' | 'night' | 'wood' | 'poppy'

export type GarlandKind =
  | 'icicles' | 'lights' | 'petals' | 'bunting' | 'leaves'
  | 'hearts' | 'atlas' | 'crescents' | 'flags' | 'pennants' | 'party'
  | 'sunny' | 'school' | 'civic'

/** Гирлянда по верху первого экрана — на всю ширину, звеньями. */
export type TopKind =
  | 'fir' | 'frost' | 'blossom' | 'apricot' | 'maple' | 'mimosa' | 'tulip'
  | 'poppy' | 'lanternsNight' | 'lanternsDay' | 'flagSwag' | 'laurel' | 'asters' | 'party'

export type LogoAccessory =
  | 'santaHat' | 'beanie' | 'flowerCrown' | 'strawHat' | 'beret'
  | 'bow' | 'doppi' | 'ribbon' | 'crescent' | 'flag' | 'laurel' | 'gradCap' | 'partyHat'

/** Анимация, которая «живёт» в самом предмете (внутри SVG) — вешается классом на корень. */
export type Motion = 'sway' | 'bob' | 'swing' | 'float' | 'none'

export interface Placement {
  /** Имя рисунка из реестра (`pieces/registry.ts`). */
  piece: string
  /** Центр рисунка по горизонтали, % ширины сцены. */
  x: number
  /** Ширина на компьютере, в cqw (1cqw = 1% ширины сцены). */
  w: number
  /** Ширина на телефоне, в cqw. Нет — на телефоне предмет не показывается. */
  wm?: number
  /** Подъём над землёй, в cqw (для того, что висит или летает). */
  y?: number
  /** Привязка к ВЕРХУ первого экрана (cqw от верхней кромки) — солнце, салют. Тогда `y` не используется. */
  top?: number
  /** То же, но на телефоне (гирлянда там занимает больше места по высоте). Нет — как `top`. */
  topm?: number
  /** Зеркально по горизонтали. */
  flip?: boolean
  /** Порядок наложения (больше — ближе к зрителю). */
  z?: number
  motion?: Motion
  /** Сдвиг начала анимации, секунды (чтобы предметы не качались в такт). */
  delay?: number
  /** Дополнительные свойства рисунка (цвет и т.п.). */
  props?: Record<string, string | boolean>
}

export interface Kit {
  id: KitId
  /** Название для админки. */
  label: string
  /** Одна фраза для админки: что на сцене. */
  blurb: string
  /** Три главных цвета набора (для плашки в админке). */
  palette: [string, string, string]
  /** Небо за сценой в превью админки: сверху → вниз. */
  sky: [string, string]
  ground: GroundKind
  garland: GarlandKind | null
  logo: LogoAccessory | null
  /** Гирлянда по верху первого экрана на всю ширину. */
  top: TopKind | null
  hero: Placement[]
  footer: Placement[]
  /** Без движения вообще (День Памяти — деликатная тема). */
  still?: boolean
}
