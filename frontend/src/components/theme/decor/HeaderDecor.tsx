'use client'
import { useDecor } from './DecorProvider'
import { Garland } from './Garland'
import { LogoDecor } from './LogoAccessory'

/** Убор на логотипе — кладётся внутрь ссылки-логотипа в шапке. */
export function HeaderLogoDecor() {
  const { kit } = useDecor()
  if (!kit?.logo) return null
  return <LogoDecor kind={kit.logo} />
}

/** Гирлянда по нижнему краю шапки (внутри неё). */
export function HeaderGarland() {
  const { kit } = useDecor()
  if (!kit?.garland) return null
  return (
    <div className={kit.still ? 'da-still' : undefined}>
      <Garland kind={kit.garland} />
    </div>
  )
}
