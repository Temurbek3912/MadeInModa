import type { Kit, KitId, Placement } from './types'
import type { SiteTheme } from '@/core/repositories/interfaces'

/**
 * Наборы декора. Одна запись — один сезон или праздник: что стоит на «полу»
 * первого экрана, что — на краю подвала, какая гирлянда в шапке, какой убор на
 * логотипе, какие ветки в углах.
 *
 * ПЛАН ОФОРМЛЕНИЯ (25.10.2026):
 *  • Палитра — у каждого набора своя (3 главных цвета в `palette`), общая
 *    основа — плоские «бумажные» аппликации в 3–4 тонах, свет сверху-слева.
 *  • Расстановка — по трём горизонтальным краям, которые у сайта уже есть:
 *    низ шапки (гирлянда), «пол» первого экрана и верх подвала. Центр первого
 *    экрана свободен — там фото.
 *  • Движение — только там, где предмет двигался бы в жизни (огоньки мигают,
 *    флаги развеваются, пар поднимается, шары покачиваются), и никогда всё
 *    сразу. День Памяти — без движения вообще.
 *  • Выключить всё это можно в админке: сезон «Оригинал» убирает и частицы,
 *    и декор.
 *
 *
 * 02.11.2026 — по просьбе владельца («не нужно забивать всё декором: оставь гирлянды и в пару мест
 * поставить элементы праздника/сезона, чтобы чувствовалось; не огромные»): на первом экране теперь
 * ДВА небольших предмета (слева ≈21% и справа ≈79% ширины — левый не под кнопкой музыки на телефоне), в подвале — ОДИН; неба (солнце, луна, салют)
 * нет. Гирлянды (шапка, верх первого экрана), убор на логотипе и «пол» не менялись. Нужно
 * больше/меньше — правь только массивы `hero`/`footer`; не возвращай россыпь из 8–10 предметов.
 *
 * Координаты `x` — % ширины сцены, `w`/`wm` — ширина предмета в cqw
 * (компьютер/телефон). Нет `wm` — на телефоне предмета нет.
 */

export const SCENE = {
  heroGround: 6.5, heroGroundM: 13,
  footH: 11, footHM: 19,
  footGround: 1.6, footGroundM: 3.2,
} as const

const p = (piece: string, x: number, w: number, o: Partial<Placement> = {}): Placement => ({ piece, x, w, ...o })

const WINTER: Kit = {
  id: 'winter',
  label: 'Зима',
  blurb: 'Снеговик, ёлка, сосульки',
  palette: ['#3F7DBA', '#F4F8FC', '#1F6148'],
  sky: ['#CFE3F5', '#EEF5FB'],
  ground: 'snow',
  garland: 'icicles',
  logo: 'beanie',
  top: 'frost',
  hero: [
    p('snowman', 21, 8.9, { wm: 19.5, z: 4, props: { hat: 'beanie', scarf: '#C73A3A' } }),
    p('fir', 79, 11.5, { wm: 24, z: 3 }),
  ],
  footer: [
    p('fir', 95, 6, { wm: 12 }),
  ],
}

const NEW_YEAR: Kit = {
  id: 'new_year',
  label: 'Новый год',
  blurb: 'Наряженная ёлка, олень, снеговик в колпаке Санты',
  palette: ['#C73A3A', '#1E7B50', '#E8B93F'],
  sky: ['#1B2B52', '#3A3F78'],
  ground: 'snow',
  garland: 'lights',
  logo: 'santaHat',
  top: 'fir',
  hero: [
    p('reindeer', 21, 12, { wm: 24, z: 4 }),
    p('xmasTree', 79, 12, { wm: 24, z: 4 }),
  ],
  footer: [
    p('snowman', 94, 4.6, { wm: 9, props: { hat: 'santa' } }),
  ],
}

const SPRING: Kit = {
  id: 'spring',
  label: 'Весна',
  blurb: 'Цветущее дерево, тюльпаны',
  palette: ['#E58AAA', '#6DAE4F', '#F5B53A'],
  sky: ['#CFEAF8', '#F1F8EC'],
  ground: 'meadow',
  garland: 'petals',
  logo: 'flowerCrown',
  top: 'blossom',
  hero: [
    p('blossomTree', 21, 12, { wm: 24, z: 3 }),
    p('tulips', 79, 7.8, { wm: 15.9, z: 4, props: { c1: '#F58FA9', c2: '#E8456B', c3: '#FFC93C' } }),
  ],
  footer: [
    p('blossomTree', 94, 6.4, { wm: 13 }),
  ],
}

const SUMMER: Kit = {
  id: 'summer',
  label: 'Лето',
  blurb: 'Подсолнух, пляжный зонтик',
  palette: ['#FFC93C', '#2F8F46', '#EC4A5F'],
  sky: ['#9AD7F5', '#E5F5FD'],
  ground: 'lawn',
  garland: 'sunny',
  logo: 'strawHat',
  top: 'apricot',
  hero: [
    p('sunflower', 21, 7.6, { wm: 14.6, z: 4 }),
    p('parasol', 79, 9.5, { wm: 19.5, z: 3, flip: true, props: { c1: '#3FB6A8', c2: '#FFF3C4' } }),
  ],
  footer: [
    p('parasol', 94, 6.4, { wm: 12, flip: true, props: { c1: '#3FB6A8', c2: '#FFF3C4' } }),
  ],
}

const AUTUMN: Kit = {
  id: 'autumn',
  label: 'Осень',
  blurb: 'Жёлтый клён, тыква',
  palette: ['#D9822B', '#9A3A22', '#E8B23E'],
  sky: ['#F3D9B8', '#FBEFD9'],
  ground: 'leaves',
  garland: 'leaves',
  logo: 'beret',
  top: 'maple',
  hero: [
    p('autumnTree', 21, 12, { wm: 24, z: 3 }),
    p('pumpkin', 79, 8.3, { wm: 17.1, z: 4, props: { c1: '#E2761B', c2: '#B85A10' } }),
  ],
  footer: [
    p('pumpkin', 94, 3.8, { wm: 8, props: { c1: '#E2761B', c2: '#B85A10' } }),
  ],
}

const WOMENS_DAY: Kit = {
  id: 'womens_day',
  label: '8 Марта',
  blurb: 'Мимоза, букет',
  palette: ['#EF6A8F', '#FFD43B', '#6FB257'],
  sky: ['#FCE0E8', '#FFF5F0'],
  ground: 'garden',
  garland: 'hearts',
  logo: 'bow',
  top: 'mimosa',
  hero: [
    p('mimosaBush', 21, 11, { wm: 22, z: 3 }),
    p('bouquet', 79, 8.8, { wm: 18.3, z: 4, props: { variant: 'mimosa' } }),
  ],
  footer: [
    p('bouquet', 94, 4.4, { wm: 9, props: { variant: 'mimosa' } }),
  ],
}

const NAVRUZ: Kit = {
  id: 'navruz',
  label: 'Навруз',
  blurb: 'Казан с паром, тюльпаны, ростки пшеницы',
  palette: ['#2E8C5A', '#D64545', '#F2B632'],
  sky: ['#D5ECF3', '#F2F8E8'],
  ground: 'sprouts',
  garland: 'atlas',
  logo: 'doppi',
  top: 'tulip',
  hero: [
    p('kazan', 21, 10, { wm: 20, z: 4 }),
    p('tulips', 79, 7.3, { wm: 14.6, z: 4, props: { c1: '#F2B632', c2: '#D64545', c3: '#F58FA9' } }),
  ],
  footer: [
    p('sproutsBowl', 94, 4.4, { wm: 9 }),
  ],
}

const MEMORIAL_DAY: Kit = {
  id: 'memorial_day',
  label: 'День Памяти и Почестей',
  blurb: 'Красные маки и гвоздики — спокойно, без движения',
  palette: ['#C8342B', '#2B2118', '#5E7F50'],
  sky: ['#D8D9DC', '#EDEDEE'],
  ground: 'poppy',
  garland: null,
  logo: 'ribbon',
  top: 'poppy',
  still: true,
  hero: [
    p('poppies', 21, 9, { wm: 18, z: 3 }),
    p('carnations', 79, 7.8, { wm: 15.9, z: 4 }),
  ],
  footer: [
    p('poppies', 94, 5, { wm: 10 }),
  ],
}

const ROZA_HAYIT: Kit = {
  id: 'roza_hayit',
  label: 'Рамазан хайит',
  blurb: 'Мечеть, фонарь, угощение',
  palette: ['#1E8F96', '#E0A82E', '#1B4655'],
  sky: ['#12263D', '#2B3F66'],
  ground: 'dusk',
  garland: 'crescents',
  logo: 'crescent',
  top: 'lanternsNight',
  hero: [
    p('mosque', 24, 15, { wm: 30, z: 3 }),
    p('lanternStand', 79, 5.4, { wm: 11, z: 4 }),
  ],
  footer: [
    p('sweetsTray', 94, 4.6, { wm: 9 }),
  ],
}

const QURBON_HAYIT: Kit = {
  id: 'qurbon_hayit',
  label: 'Курбан хайит',
  blurb: 'Мечеть, фонарь, сладости',
  palette: ['#2E8C5A', '#E0A82E', '#F3EBD8'],
  sky: ['#F6E7BE', '#FBF3DC'],
  ground: 'gold',
  garland: 'pennants',
  logo: 'crescent',
  top: 'lanternsDay',
  hero: [
    p('mosque', 24, 15, { wm: 30, z: 3, props: { wall: '#F3EBD8', dome: '#2E8C5A', domeDark: '#1F6B44' } }),
    p('lanternStand', 79, 5.4, { wm: 11, z: 4, props: { c: '#E0A82E' } }),
  ],
  footer: [
    p('sweetsTray', 94, 4.6, { wm: 9, props: { tile: '#2E8C5A', tile2: '#1F6B44' } }),
  ],
}

const INDEPENDENCE_DAY: Kit = {
  id: 'independence_day',
  label: 'День независимости',
  blurb: 'Флаг, шары в цветах флага',
  palette: ['#0099B5', '#FFFFFF', '#1EB53A'],
  sky: ['#9AD7F5', '#E5F5FD'],
  ground: 'lawn',
  garland: 'flags',
  logo: 'flag',
  top: 'flagSwag',
  hero: [
    p('flagPole', 21, 8, { wm: 16, z: 4 }),
    p('balloons', 79, 6.1, { wm: 12.2, z: 5, motion: 'bob', delay: -2.6, props: { variant: 'flag' } }),
  ],
  footer: [
    p('flagPole', 94, 5, { wm: 10, flip: true }),
  ],
}

const TEACHERS_DAY: Kit = {
  id: 'teachers_day',
  label: 'День учителя',
  blurb: 'Книги, глобус, доска',
  palette: ['#8E2F4B', '#2F5D50', '#E0A82E'],
  sky: ['#F2E6CF', '#FAF3E3'],
  ground: 'wood',
  garland: 'school',
  logo: 'gradCap',
  top: 'asters',
  hero: [
    p('bookStack', 21, 9.2, { wm: 18.3, z: 4 }),
    p('globe', 79, 7.3, { wm: 14.6, z: 4 }),
  ],
  footer: [
    p('chalkboard', 94, 6.2, { wm: 12 }),
  ],
}

const CONSTITUTION_DAY: Kit = {
  id: 'constitution_day',
  label: 'День Конституции',
  blurb: 'Флаг, Конституция, весы',
  palette: ['#1F3A5F', '#E0A82E', '#F4F1E6'],
  sky: ['#14233D', '#2C4670'],
  ground: 'night',
  garland: 'civic',
  logo: 'laurel',
  top: 'laurel',
  hero: [
    p('flagPole', 21, 8, { wm: 16, z: 4 }),
    p('constBook', 79, 8, { wm: 16, z: 4 }),
  ],
  footer: [
    p('scales', 94, 4.6, { wm: 9 }),
  ],
}

const CELEBRATION: Kit = {
  id: 'celebration',
  label: 'Праздник',
  blurb: 'Торт, шары, подарок',
  palette: ['#FF5C8A', '#FFC93C', '#3FB6A8'],
  sky: ['#E7DDFB', '#FFF4F8'],
  ground: 'garden',
  garland: 'party',
  logo: 'partyHat',
  top: 'party',
  hero: [
    p('cake', 21, 10, { wm: 20.7, z: 5 }),
    p('balloons', 79, 6.8, { wm: 13.4, z: 4, motion: 'bob', delay: -2.4, props: { c1: '#3FB6A8', c2: '#FF8A5B', c3: '#6C8CFF' } }),
  ],
  footer: [
    p('giftBox', 94, 3.2, { wm: 6, props: { body: '#FF5C8A', ribbon: '#F4F8FC' } }),
  ],
}

const KITS: Partial<Record<KitId, Kit>> = {
  winter: WINTER,
  spring: SPRING,
  summer: SUMMER,
  autumn: AUTUMN,
  new_year: NEW_YEAR,
  womens_day: WOMENS_DAY,
  navruz: NAVRUZ,
  memorial_day: MEMORIAL_DAY,
  roza_hayit: ROZA_HAYIT,
  qurbon_hayit: QURBON_HAYIT,
  independence_day: INDEPENDENCE_DAY,
  teachers_day: TEACHERS_DAY,
  constitution_day: CONSTITUTION_DAY,
  celebration: CELEBRATION,
}

export function getKit(id: KitId): Kit | null {
  return KITS[id] ?? null
}

export function allKits(): Kit[] {
  return Object.values(KITS) as Kit[]
}

const SEASON_KITS: Record<string, KitId> = { winter: 'winter', spring: 'spring', summer: 'summer', autumn: 'autumn' }

/**
 * Какой набор показывать сейчас. Строго ОДИН (правило владельца от 28.08):
 * праздник полностью замещает сезон. Сезон «Оригинал» (`all`) — без декора
 * вообще, как и у падающих частиц.
 */
export function resolveKitId(theme: Pick<SiteTheme, 'activeSeason' | 'activeHoliday'> | null | undefined): KitId | null {
  if (!theme || !theme.activeSeason || theme.activeSeason === 'all') return null
  const hk = theme.activeHoliday?.key
  if (hk) return (getKit(hk as KitId) ? (hk as KitId) : 'celebration')
  return SEASON_KITS[theme.activeSeason] ?? null
}

export function resolveKit(theme: Pick<SiteTheme, 'activeSeason' | 'activeHoliday'> | null | undefined): Kit | null {
  const id = resolveKitId(theme)
  return id ? getKit(id) : null
}
