import type { CSSProperties } from 'react'
import type { Placement } from '@/lib/decor/types'
import { PIECES } from './pieces/registry'
import { usePhoneLayout } from './usePhoneLayout'

type Vars = CSSProperties & Record<`--${string}`, string | number | undefined>

/** Один предмет на сцене. Размеры — в cqw (см. globals.css, «НАБОРЫ ДЕКОРА»). */
export function Item({ pl }: { pl: Placement }) {
  const Piece = PIECES[pl.piece]
  if (!Piece) return null
  const style: Vars = {
    '--x': pl.x,
    '--w': pl.w,
    '--wm': pl.wm ?? 0,
    '--y': pl.y ?? 0,
    '--z': pl.z ?? 2,
  }
  if (pl.top !== undefined) style['--top'] = pl.top
  if (pl.topm !== undefined) style['--topm'] = pl.topm
  const cls = ['da-item', pl.flip ? 'is-flip' : '', pl.wm ? '' : 'no-m', pl.top !== undefined ? 'from-top' : ''].filter(Boolean).join(' ')
  const motion = pl.motion && pl.motion !== 'none' ? `da-g da-${pl.motion}` : ''
  const inner = <Piece {...(pl.props ?? {})} />
  return (
    <div className={cls} style={style}>
      {motion ? (
        <div className={motion} style={{ animationDelay: `${pl.delay ?? 0}s`, transformBox: 'border-box' }}>
          {inner}
        </div>
      ) : (
        inner
      )}
    </div>
  )
}

/**
 * `skipPhoneHidden` — на телефоне предметы без `wm` (ширины для телефона) CSS прячет
 * (`.da-item.no-m { display: none }`), но в DOM они всё равно стояли и стоили стилей/раскладки:
 * на первом экране это 80–170 узлов из 430–750. Поэтому на телефоне их просто не рисуем.
 * Вид не меняется — они и так были `display: none`. В превью админки (`.da-pv`, всегда
 * «компьютерная» раскладка) флаг не включают. `key` считается по исходному индексу, чтобы при
 * повороте телефона/смене ширины остальные предметы не пересоздавались.
 */
export function Items({ placements, skipPhoneHidden = false }: { placements: Placement[]; skipPhoneHidden?: boolean }) {
  const phone = usePhoneLayout()
  const drop = skipPhoneHidden && phone
  return (
    <>
      {placements.map((pl, i) => (drop && !pl.wm ? null : <Item key={`${pl.piece}-${i}`} pl={pl} />))}
    </>
  )
}
