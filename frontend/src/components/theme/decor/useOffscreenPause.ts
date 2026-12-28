'use client'
import { useEffect, type RefObject } from 'react'

/**
 * Сцена (первый экран / полоса над подвалом) за пределами видимой области —
 * её анимации снимаются (`animation: none`, не `paused`: см. комментарий в globals.css).
 *
 * Зачем: анимации дочерних элементов SVG (мерцание гирлянд, покачивание
 * предметов) браузер считает в ГЛАВНОМ потоке, а не на видеокарте. У праздничных
 * наборов их ~100–250 одновременно, и на слабом телефоне они съедают главный
 * поток даже тогда, когда сцены не видно (прокрутили вниз — герой за кадром,
 * сверху страницы — подвал). Замер (CPU ×4, «Новый год»): прокручено вниз —
 * занятость главного потока 72%, почти как наверху (70%) — анимации крутились
 * впустую.
 *
 * Как: IntersectionObserver ставит на корень сцены атрибут `data-da-off`
 * (CSS `.da-scene[data-da-off] *` → `animation: none`). Именно
 * атрибут, а не класс: React перезаписывает `className` целиком при
 * перерисовке, а чужие атрибуты не трогает. Запас `rootMargin` — сцена
 * «просыпается» чуть раньше, чем въедет в кадр, и снятие анимаций не видно. Когда
 * IntersectionObserver нет (очень старые браузеры) — ничего не делаем:
 * анимации идут как раньше.
 */
export function useOffscreenPause(ref: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    const el = ref.current
    if (!enabled || !el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      entries => {
        // последняя запись — самое свежее состояние
        const last = entries[entries.length - 1]
        if (!last) return
        if (last.isIntersecting) el.removeAttribute('data-da-off')
        else el.setAttribute('data-da-off', '')
      },
      { rootMargin: '160px 0px' }
    )
    io.observe(el)
    return () => {
      io.disconnect()
      el.removeAttribute('data-da-off')
    }
  }, [ref, enabled])
}
