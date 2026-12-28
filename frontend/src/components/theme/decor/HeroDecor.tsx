'use client'
import { useRef, type CSSProperties } from 'react'
import { SCENE } from '@/lib/decor/kits'
import type { Kit } from '@/lib/decor/types'
import { useDecor } from './DecorProvider'
import { Ground } from './Ground'
import { Items } from './Scene'
import { TopGarland } from './TopGarland'
import { useOffscreenPause } from './useOffscreenPause'

type Vars = CSSProperties & Record<`--${string}`, string | number>

/** Диорама на «полу» первого экрана + гирлянда по верху + небо. Центр — свободен (там фото). */
export function HeroScene({ kit, preview = false }: { kit: Kit; preview?: boolean }) {
  const stage: Vars = {
    '--sh': 20, '--gh': SCENE.heroGround, '--ghm': SCENE.heroGroundM,
    '--base': SCENE.heroGround * 0.42, '--basem': SCENE.heroGroundM * 0.42,
  }
  const rootRef = useRef<HTMLDivElement>(null)
  // В админке (preview) сцена показывается как раньше — без паузы.
  useOffscreenPause(rootRef, !preview)
  const sky = kit.hero.filter(pl => pl.top !== undefined)
  const floor = kit.hero.filter(pl => pl.top === undefined)
  return (
    <div ref={rootRef} className={`da-scene da-hero${kit.still ? ' da-still' : ''}${preview ? ' da-pv' : ''}`} aria-hidden="true">
      {kit.top && <TopGarland kind={kit.top} />}
      {/* Небо: солнце, луна, салют — привязаны к ВЕРХУ экрана, а не к «полу» */}
      {sky.length > 0 && (
        <div className="da-sky">
          <Items placements={sky} skipPhoneHidden={!preview} />
        </div>
      )}
      <div className="da-stage da-hero-stage" style={stage}>
        <Ground kind={kit.ground} />
        <Items placements={floor} skipPhoneHidden={!preview} />
      </div>
    </div>
  )
}

export default function HeroDecor() {
  const { kit } = useDecor()
  if (!kit) return null
  return <HeroScene kit={kit} />
}
