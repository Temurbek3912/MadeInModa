'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { SCENE } from '@/lib/decor/kits'
import type { Kit } from '@/lib/decor/types'
import { useDecor } from './DecorProvider'
import { Ground } from './Ground'
import { Items } from './Scene'
import { useOffscreenPause } from './useOffscreenPause'

type Vars = CSSProperties & Record<`--${string}`, string | number>

/**
 * Полоса над подвалом: предметы стоят на его верхней кромке. Занимает место в
 * потоке (а не накладывается), поэтому ничего из контента над подвалом не закрывает.
 */
export function FooterScene({ kit, preview = false }: { kit: Kit; preview?: boolean }) {
  const stage: Vars = {
    '--sh': SCENE.footH, '--shm': SCENE.footHM,
    '--gh': SCENE.footGround, '--ghm': SCENE.footGroundM,
    '--base': SCENE.footGround * 0.3, '--basem': SCENE.footGroundM * 0.3,
  }
  const rootRef = useRef<HTMLDivElement>(null)
  useOffscreenPause(rootRef, !preview)
  // Полоса стоит в самом низу страницы (на главной ≈5000 px от верха), а её ~240 узлов
  // (земля + предметы) раньше строились сразу при загрузке: ≈15% всех узлов страницы и столько же
  // работы стилей/раскладки — ради картинки, которую большинство покупателей не видит в первые
  // секунды. Теперь внутренности появляются, когда до полосы остаётся ~1200 px прокрутки; сама
  // `.da-stage` (с заданной высотой) стоит с первого кадра, поэтому ничего не сдвигается. В превью
  // админки и в браузерах без IntersectionObserver — рисуем сразу, как раньше.
  const [near, setNear] = useState(preview)
  useEffect(() => {
    if (near) return
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); return }
    const io = new IntersectionObserver(
      entries => { if (entries.some(e => e.isIntersecting)) { setNear(true); io.disconnect() } },
      { rootMargin: '1200px 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [near])
  return (
    <div ref={rootRef} className={`da-scene da-footer${kit.still ? ' da-still' : ''}${preview ? ' da-pv' : ''}`} aria-hidden="true">
      <div className="da-stage" style={stage}>
        {near && (
          <>
            <Ground kind={kit.ground} variant={1} />
            <Items placements={kit.footer} skipPhoneHidden={!preview} />
          </>
        )}
      </div>
    </div>
  )
}

export default function FooterDecor() {
  const { kit } = useDecor()
  if (!kit) return null
  return <FooterScene kit={kit} />
}
