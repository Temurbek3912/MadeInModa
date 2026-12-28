import type { ReactElement } from 'react'
import type { PieceProps } from './util'
import { Fir, FirSmall, Snowman } from './winter'
import { XmasTree, Reindeer, GiftBox, GiftStack } from './newyear'
import { BlossomTree, Tulips, Butterfly, Daisies } from './spring'
import { Sun, Sunflower, Watermelon, Parasol } from './summer'
import { AutumnTree, Pumpkin, Mushrooms, LeafPile } from './autumn'
import { Bouquet, MimosaBush } from './womens'
import { Kazan, Doira, SproutsBowl } from './navruz'
import { Poppies, Carnations } from './memorial'
import { Mosque, Portal, LanternStand, CrescentPole, SweetsTray, Moon } from './hayit'
import { FlagPole } from './independence'
import { BookStack, Globe, Chalkboard, Scales, ConstBook } from './school'
import { Balloons, Cake, Fireworks } from './party'

export type PieceComponent = (props: PieceProps) => ReactElement

/** Все рисунки по именам, на которые ссылаются наборы (`lib/decor/kits.ts`). */
export const PIECES: Record<string, PieceComponent> = {
  fir: Fir,
  firSmall: FirSmall,
  snowman: Snowman,
  xmasTree: XmasTree,
  reindeer: Reindeer,
  giftBox: GiftBox,
  giftStack: GiftStack,
  blossomTree: BlossomTree,
  tulips: Tulips,
  butterfly: Butterfly,
  daisies: Daisies,
  sun: Sun,
  sunflower: Sunflower,
  watermelon: Watermelon,
  parasol: Parasol,
  autumnTree: AutumnTree,
  pumpkin: Pumpkin,
  mushrooms: Mushrooms,
  leafPile: LeafPile,
  bouquet: Bouquet,
  mimosaBush: MimosaBush,
  kazan: Kazan,
  doira: Doira,
  sproutsBowl: SproutsBowl,
  poppies: Poppies,
  carnations: Carnations,
  mosque: Mosque,
  portal: Portal,
  lanternStand: LanternStand,
  crescentPole: CrescentPole,
  sweetsTray: SweetsTray,
  moon: Moon,
  flagPole: FlagPole,
  bookStack: BookStack,
  globe: Globe,
  chalkboard: Chalkboard,
  scales: Scales,
  constBook: ConstBook,
  balloons: Balloons,
  cake: Cake,
  fireworks: Fireworks,
}
