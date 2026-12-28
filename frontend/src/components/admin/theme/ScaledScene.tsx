'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Ширина, в которой рисуется настоящий сайт: сцену строим как на экране компьютера и уменьшаем. */
export const BASE_W = 1440

/**
 * Показывает кусок настоящего сайта (шириной 1440px), уменьшенный до ширины блока.
 * Так превью в админке — не отдельная картинка, а те же компоненты, что на сайте.
 */
export function ScaledScene({ height, background, children, className }: {
  height: number
  background?: string
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    setW(el.clientWidth)
    const ro = new ResizeObserver(entries => setW(entries[0].contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const s = w > 0 ? w / BASE_W : 0.25
  return (
    <div ref={ref} className={`relative overflow-hidden ${className ?? ''}`} style={{ height: height * s, background }}>
      <div
        aria-hidden="true"
        style={{ position: 'absolute', left: 0, top: 0, width: BASE_W, height, transform: `scale(${s})`, transformOrigin: 'top left' }}
      >
        {children}
      </div>
    </div>
  )
}
