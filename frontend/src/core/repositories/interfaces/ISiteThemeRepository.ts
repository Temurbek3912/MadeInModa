import type { Holiday, Season } from '@/core/domain'

export interface SiteTheme {
  id: string
  /**
   * 2026-08-11: три режима —
   *  'auto'    — сезон вычислен из календарной даты;
   *  'default' — админ явно выбрал нейтральное оформление ("оригинал",
   *              подходящий любому сезону — activeSeason='all' в этом
   *              режиме, тот же смысл, что у Product.season='all');
   *  'manual'  — форсирован конкретный сезон.
   */
  seasonMode: 'auto' | 'default' | 'manual'
  /** В режиме 'default' — 'all' (без сезонного декора/подборки, обычный вид сайта). */
  activeSeason: Season
  /** Совпадает с activeSeason, когда seasonMode !== 'auto'; иначе null. */
  seasonOverride: Season | null

  /**
   * Phase C — праздники, независимо от сезона (можно быть в "авто" по
   * сезону и одновременно форсировать конкретный праздник, и наоборот).
   * 'auto' — определяется по датам (с запасом заранее, см. backend
   * HolidayService); 'manual' — форсирован вручную.
   */
  holidayMode: 'auto' | 'manual'
  /**
   * Праздник, активный ПРЯМО СЕЙЧАС — полный объект, не только id (не
   * нужно отдельно резолвить имя для декора/заголовка). `null` — сейчас
   * нет активного праздника (обычное дело большую часть года). Когда
   * задан — ПОДМЕНЯЕТ отображаемый сезон целиком (Новый год ЕСТЬ зимнее
   * оформление, не поверх него), см. SeasonalDecor.tsx.
   */
  activeHoliday: Holiday | null
  /** id форсированного праздника, когда holidayMode === 'manual'; иначе null. */
  holidayOverride: string | null

  /**
   * 2026-08-11, Phase D: "музыка сама меняется при смене сезона/праздника" —
   * достаточно следить за ЭТИМ одним полем. Приоритет: активный праздник
   * со своим треком > трек активного сезона > null (владелец ещё ничего
   * не загрузил — кнопка музыки в этом случае неактивна, см. MusicPlayer.tsx).
   */
  musicUrl: string | null
  /** Сырые значения по каждому сезону — нужны админке для показа/редактирования всех 4 сразу. */
  musicUrlSpring: string | null
  musicUrlSummer: string | null
  musicUrlAutumn: string | null
  musicUrlWinter: string | null
}

export interface ISiteThemeRepository {
  get(): Promise<SiteTheme>
  /** `null` — режим "авто". `'all'` — режим "дефолтное оформление". Конкретный сезон — форсировать его. */
  setSeasonOverride(season: Season | null): Promise<SiteTheme>
  /** `null` — сброс в режим "авто" (определение праздника по датам). */
  setHolidayOverride(holidayId: string | null): Promise<SiteTheme>
  /** Один сезон за раз — владелец добавляет треки по мере появления файлов. `url: null` убирает трек. */
  setSeasonMusicUrl(season: Season, url: string | null): Promise<SiteTheme>
}
