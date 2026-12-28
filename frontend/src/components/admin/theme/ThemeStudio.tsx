'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useSiteTheme } from '@/hooks/useSiteTheme'
import { useHolidays } from '@/hooks/useHolidays'
import type { Holiday, Season } from '@/core/domain'
import { getKit, resolveKit } from '@/lib/decor/kits'
import type { Kit, KitId } from '@/lib/decor/types'
import { MOVABLE_HOLIDAY_KEYS, formatHolidayDates } from '@/lib/decor/holidayDates'
import { KitFullPreview, KitThumb } from './KitScene'
import HolidayEditModal from './HolidayEditModal'

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
const SEASON_NAME: Record<Season, string> = { spring: 'Весна', summer: 'Лето', autumn: 'Осень', winter: 'Зима', all: 'Оригинал' }

const BTN = 'text-sm font-medium px-3.5 py-2 rounded-lg border-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
const BTN_DARK = `${BTN} bg-[#0A0A0A] text-white border-[#0A0A0A] hover:bg-[#2A2A2A]`
const BTN_LINE = `${BTN} border-[#E8E8E8] text-[#0A0A0A] hover:border-[#0A0A0A]`

/** Праздник → набор. У праздников, которых в комплекте нет (владелец когда-то завёл сам), — общий «Праздник». */
const kitOfHoliday = (key: string): Kit | null => getKit(key as KitId) ?? getKit('celebration')

function Dots({ kit }: { kit: Kit }) {
  return (
    <span className="inline-flex gap-1 align-middle" aria-hidden="true">
      {kit.palette.map(c => <span key={c} className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ background: c }} />)}
    </span>
  )
}

/** Плитка-афиша: сцена набора сверху (живая, оживает при наведении), подпись и действия снизу. */
function Poster({ kit, title, meta, note, badge, current, dim, actions, onPreview }: {
  kit: Kit
  title: string
  meta: string
  note?: string
  badge?: string
  current?: boolean
  dim?: boolean
  actions: ReactNode
  onPreview: () => void
}) {
  const [hover, setHover] = useState(false)
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-xl bg-white border ${current ? 'border-[#C9962E] ring-2 ring-[#C9962E]/40' : 'border-[#E8E8E8]'}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <div className="relative">
        <KitThumb kit={kit} animated={hover} dim={dim} />
        {badge && (
          <span className={`absolute left-3 top-3 text-xs font-medium px-2.5 py-1 rounded-full ${current ? 'bg-[#C9962E] text-[#0A0A0A]' : 'bg-[#0A0A0A] text-white'}`}>
            {badge}
          </span>
        )}
        <button
          onClick={onPreview}
          className="absolute right-3 top-3 text-xs font-medium px-2.5 py-1 rounded-full bg-white/90 text-[#0A0A0A] hover:bg-white focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
        >
          Посмотреть
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h4 className="flex items-start justify-between gap-3 font-serif text-xl leading-tight text-[#0A0A0A]">
            <span>{title}</span>
            <span className="mt-1.5 flex-shrink-0"><Dots kit={kit} /></span>
          </h4>
          <p className="text-sm text-[#707070] mt-0.5">{meta}</p>
        </div>
        <p className="text-sm text-[#0A0A0A]/80">{kit.blurb}</p>
        {note && <p className="text-xs text-[#7A3348] bg-[#FBEFF2] rounded-md px-2.5 py-1.5">{note}</p>}
        <div className="mt-auto flex flex-wrap gap-2 pt-1">{actions}</div>
      </div>
    </article>
  )
}

export default function ThemeStudio() {
  const { theme, isLoading, isSaving, saveError, setSeasonOverride, setHolidayOverride, setSeasonMusicUrl } = useSiteTheme()
  const { holidays, isSubmitting, submitError, update } = useHolidays()
  const [preview, setPreview] = useState<{ kit: Kit; title: string } | null>(null)
  const [editing, setEditing] = useState<Holiday | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!preview) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPreview(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview])

  if (isLoading) return <p className="text-sm text-[#707070]">Загрузка…</p>
  if (!theme) return <p className="text-sm text-[var(--rose-text)]">Не удалось загрузить настройки оформления сайта.</p>

  const activeKit = resolveKit(theme)
  const holidayOnSite = theme.activeHoliday && theme.activeSeason !== 'all' ? theme.activeHoliday : null
  const title = holidayOnSite ? holidayOnSite.name : SEASON_NAME[theme.activeSeason]
  const anyManual = theme.seasonMode !== 'auto' || theme.holidayMode === 'manual'
  const originalOn = theme.seasonMode === 'default'

  const how = originalOn
    ? 'Выбран «Оригинал»: сайт без декора и падающих частиц. Праздники в это время тоже не показываются.'
    : holidayOnSite
      ? `${theme.holidayMode === 'auto' ? 'Праздник включился сам по датам' : 'Праздник выбран вручную'} и заменяет сезон — оба сразу не показываются.`
      : theme.seasonMode === 'auto'
        ? 'Сезон определён по календарю.'
        : 'Сезон выбран вручную.'

  async function backToAuto() {
    if (theme!.seasonMode !== 'auto') await setSeasonOverride(null)
    if (theme!.holidayMode === 'manual') await setHolidayOverride(null)
  }

  const musicOf: Record<string, string | null> = {
    spring: theme.musicUrlSpring, summer: theme.musicUrlSummer, autumn: theme.musicUrlAutumn, winter: theme.musicUrlWinter,
  }

  return (
    <div className="space-y-10">
      {/* ───── Сейчас на сайте ───── */}
      <section className="grid overflow-hidden rounded-2xl bg-[var(--ink)] text-white lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {activeKit ? (
            <KitThumb kit={activeKit} animated />
          ) : (
            <div className="flex h-full min-h-[180px] items-center justify-center bg-[#1A1A1A] p-8 text-center text-sm text-white/70">
              Декор выключен — сайт показывается в обычном виде.
            </div>
          )}
        </div>
        <div className="flex flex-col justify-between gap-6 p-6">
          <div>
            <p className="text-sm text-white/70">Сейчас на сайте</p>
            <h3 className="mt-1 font-serif text-3xl leading-tight">{title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-white/75">{how}</p>
          </div>
          <div className="flex flex-col gap-2">
            {activeKit && (
              <button onClick={() => setPreview({ kit: activeKit, title })} className="text-sm font-medium px-3.5 py-2 rounded-lg bg-white text-[#0A0A0A] hover:bg-white/90 transition-colors">
                Посмотреть шапку и подвал
              </button>
            )}
            <button
              onClick={backToAuto}
              disabled={isSaving || !anyManual}
              className="text-sm font-medium px-3.5 py-2 rounded-lg border-2 border-white/30 text-white hover:border-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {anyManual ? 'Всё по календарю' : 'Всё идёт по календарю'}
            </button>
          </div>
        </div>
      </section>

      {saveError && <p role="alert" className="text-sm text-[var(--rose-text)]">{saveError}</p>}

      {/* ───── Сезоны ───── */}
      <section>
        <div className="mb-4">
          <h3 className="font-serif text-2xl font-normal text-[#0A0A0A]">Сезоны</h3>
          <p className="text-sm text-[#707070] mt-1 max-w-2xl">
            По умолчанию сезон меняется сам по календарю. Управляет декором, сезонной подборкой на главной и блоком «Похожие товары».
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SEASONS.map(season => {
            const kit = getKit(season)
            if (!kit) return null
            const chosen = theme.seasonMode === 'manual' && theme.seasonOverride === season
            const byCalendar = theme.seasonMode === 'auto' && theme.activeSeason === season
            return (
              <Poster
                key={season}
                kit={kit}
                title={SEASON_NAME[season]}
                meta={byCalendar ? 'Идёт по календарю' : chosen ? 'Выбрана вручную' : 'Не включена'}
                badge={byCalendar || chosen ? 'Сезон сайта' : undefined}
                current={(byCalendar || chosen) && !holidayOnSite && !originalOn}
                onPreview={() => setPreview({ kit, title: SEASON_NAME[season] })}
                actions={
                  <button onClick={() => setSeasonOverride(season)} disabled={isSaving || chosen} className={chosen ? BTN_DARK : BTN_LINE}>
                    {chosen ? 'Выбрана' : 'Включить этот сезон'}
                  </button>
                }
              />
            )
          })}
          <article className={`flex flex-col justify-center gap-5 rounded-xl border-2 border-dashed p-5 sm:col-span-2 lg:col-span-2 ${originalOn ? 'border-[#0A0A0A] bg-white' : 'border-[#D6D6D6] bg-[#FAFAFA]'}`}>
            <div>
              <h4 className="font-serif text-xl text-[#0A0A0A]">Оригинал</h4>
              <p className="text-sm text-[#707070] mt-0.5">{originalOn ? 'Включён' : 'Не включён'}</p>
              <p className="text-sm text-[#0A0A0A]/80 mt-3">
                Обычный вид сайта: без декора, без падающих частиц и без сезонной подборки. Подходит на любое время года.
              </p>
            </div>
            <button onClick={() => setSeasonOverride('all')} disabled={isSaving || originalOn} className={`self-start ${originalOn ? BTN_DARK : BTN_LINE}`}>
              {originalOn ? 'Включён' : 'Включить «Оригинал»'}
            </button>
          </article>
        </div>
      </section>

      {/* ───── Праздники ───── */}
      <section>
        <div className="mb-4">
          <h3 className="font-serif text-2xl font-normal text-[#0A0A0A]">Праздники</h3>
          <p className="text-sm text-[#707070] mt-1 max-w-2xl">
            Набор праздников постоянный: добавить новый или удалить нельзя, можно изменить название, даты, музыку и включить или выключить.
            Праздник включается сам примерно за 7 дней до даты и целиком заменяет сезон (Новый год — это и есть зимнее оформление).
          </p>
        </div>
        {!holidays ? (
          <p className="text-sm text-[#707070]">Загрузка…</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {holidays.map(h => {
              const kit = kitOfHoliday(h.key)
              if (!kit) return null
              const forced = theme.holidayOverride === h.id
              const onSite = holidayOnSite?.id === h.id
              const meta = `${formatHolidayDates(h)}${h.musicUrl ? ' · есть музыка' : ''}`
              return (
                <Poster
                  key={h.id}
                  kit={kit}
                  title={h.name}
                  meta={meta}
                  badge={onSite ? 'Сейчас на сайте' : forced ? 'Выбран вручную' : !h.isActive ? 'Выключен' : undefined}
                  current={onSite}
                  dim={!h.isActive}
                  note={MOVABLE_HOLIDAY_KEYS.includes(h.key) ? 'Дата каждый год другая — проверьте её на этот год.' : undefined}
                  onPreview={() => setPreview({ kit, title: h.name })}
                  actions={
                    <>
                      {h.isActive && (
                        <button onClick={() => setHolidayOverride(forced ? null : h.id)} disabled={isSaving} className={forced ? BTN_DARK : BTN_LINE}>
                          {forced ? 'Вернуть авто' : 'Показать сейчас'}
                        </button>
                      )}
                      <button onClick={() => setEditing(h)} className={BTN_LINE}>Изменить</button>
                    </>
                  }
                />
              )
            })}
          </div>
        )}
      </section>

      {/* ───── Музыка сезонов ───── */}
      <section>
        <details className="group rounded-xl border border-[#E8E8E8] bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
            <span>
              <span className="block font-serif text-xl text-[#0A0A0A]">Музыка сезонов</span>
              <span className="block text-sm text-[#707070] mt-0.5">Трек играет на сайте, пока идёт сезон. Музыку праздника задают в «Изменить» у самого праздника.</span>
            </span>
            <span className="ml-4 text-sm text-[#707070] group-open:hidden">Показать</span>
            <span className="ml-4 hidden text-sm text-[#707070] group-open:inline">Скрыть</span>
          </summary>
          <div className="space-y-3 border-t border-[#E8E8E8] px-5 py-4">
            {SEASONS.map(season => {
              const current = musicOf[season] ?? ''
              const value = drafts[season] ?? current
              return (
                <div key={season} className="flex items-center gap-3">
                  <span className="w-16 flex-shrink-0 text-base text-[#707070]">{SEASON_NAME[season]}</span>
                  <input
                    value={value}
                    onChange={e => setDrafts(d => ({ ...d, [season]: e.target.value }))}
                    placeholder="https://…/track.mp3"
                    inputMode="url"
                    aria-label={`Музыка: ${SEASON_NAME[season]}`}
                    className="min-w-0 flex-1 rounded-lg border-2 border-[#E8E8E8] px-3 py-2.5 text-base focus:border-[#0A0A0A] focus:outline-none"
                  />
                  <button
                    onClick={() => setSeasonMusicUrl(season, value.trim() || null)}
                    disabled={isSaving || value.trim() === current}
                    className={BTN_DARK}
                  >
                    Сохранить
                  </button>
                </div>
              )
            })}
          </div>
        </details>
      </section>

      {/* ───── Полный предпросмотр ───── (в body: поверх верхней панели и меню админки) */}
      {preview && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={() => setPreview(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Предпросмотр: ${preview.title}`}
            className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3">
              <h3 className="font-serif text-xl text-[#0A0A0A]">{preview.title}</h3>
              <button onClick={() => setPreview(null)} className={BTN_LINE}>Закрыть</button>
            </div>
            <KitFullPreview kit={preview.kit} />
            <p className="px-5 py-3 text-sm text-[#707070]">
              Так выглядят шапка (гирлянда и убор на логотипе), первый экран и край подвала. Центр первого экрана остаётся свободным — там фото.
            </p>
          </div>
        </div>,
        document.body,
      )}

      {editing && (
        <HolidayEditModal
          holiday={editing}
          isSubmitting={isSubmitting}
          error={submitError}
          onSave={input => update(editing.id, input)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
