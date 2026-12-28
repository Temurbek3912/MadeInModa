'use client'
import { useEffect, useRef, useState } from 'react'
import { useSiteTheme } from '@/hooks/useSiteTheme'
import { useCookieConsent } from '@/hooks/useCookieConsent'

/**
 * 2026-08-11, Phase D (по запросу владельца): "нет пока что готовой
 * музыки, просто подготовить кнопку, я потом вставлю сам" — реальных
 * аудиофайлов нет ни у одного сезона/праздника на момент написания, кнопка
 * должна корректно работать (быть видимой, но неактивной) и без них —
 * владелец сам вставит ссылки на треки позже через админку (SettingsView
 * → вкладка "Оформление").
 *
 * Автовоспроизведение браузеры блокируют без явного жеста пользователя —
 * это не проблема здесь именно потому, что кнопка ручная: первый клик сам
 * и есть тот самый жест, дальше вкладка "разблокирована" на всю сессию, и
 * смену трека при смене сезона/праздника (см. useEffect ниже) браузер уже
 * разрешает без нового клика, пока музыка уже играла.
 */
/**
 * Тот же поллинг, что и в SeasonalDecor.tsx (см. докстринг там, пункт 2) —
 * иначе на уже открытой вкладке смена трека при смене сезона/праздника в
 * админке узнавалась бы только декором, а не плеером, и они бы разошлись.
 */
const THEME_POLL_INTERVAL_MS = 60_000

export default function MusicPlayer() {
  const { theme, refetch } = useSiteTheme()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const musicUrl = theme?.musicUrl ?? null
  /* 23.09.2026: см. тот же комментарий в ContactButton.tsx — CookieConsentBanner
     (z-[90], во всю ширину, fixed bottom-0) перекрывал эту кнопку, пока
     согласие не дано, обе стояли на bottom-5. */
  const { consent } = useCookieConsent()
  const bottomClass = consent === null ? 'bottom-24 sm:bottom-20' : 'bottom-5'

  useEffect(() => {
    const interval = setInterval(() => { refetch() }, THEME_POLL_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [refetch])

  // "Музыка сама меняется при смене сезона/праздника" — следим только за
  // musicUrl (не за isPlaying: иначе каждый toggle() пересоздавал бы этот
  // эффект без необходимости — текущее состояние воспроизведения читаем
  // прямо с audio-элемента, а не из React state, ref на замыкание не нужен).
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!musicUrl) {
      audio.pause()
      setIsPlaying(false)
      return
    }
    if (audio.src === musicUrl) return
    const wasPlaying = !audio.paused
    audio.src = musicUrl
    if (wasPlaying) {
      audio.play().catch(() => setIsPlaying(false))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [musicUrl])

  function toggle() {
    const audio = audioRef.current
    if (!audio || !musicUrl) return
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false))
    } else {
      audio.pause()
      setIsPlaying(false)
    }
  }

  return (
    <>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- фоновая музыка, не контент с речью */}
      <audio ref={audioRef} loop />
      <button
        onClick={toggle}
        disabled={!musicUrl}
        aria-label={musicUrl ? (isPlaying ? 'Выключить музыку' : 'Включить музыку') : 'Музыка ещё не добавлена'}
        title={musicUrl ? undefined : 'Музыка ещё не добавлена'}
        className={`fixed ${bottomClass} left-5 z-40 w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all
          ${musicUrl ? 'bg-[var(--ink)] text-white hover:scale-105 cursor-pointer' : 'bg-[var(--gray-light)] text-[var(--gray-border)] cursor-not-allowed'}`}
      >
        {isPlaying ? <PauseIcon /> : <NoteIcon />}
      </button>
    </>
  )
}

function NoteIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
      <path d="M9 18V5l12-2v13" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  )
}

function PauseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  )
}
