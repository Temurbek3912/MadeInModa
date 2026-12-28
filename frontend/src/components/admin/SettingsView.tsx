'use client'
import { useState } from 'react'
import ThemeStudio from './theme/ThemeStudio'

// 27.09.2026: "reviews" и "google_login" раньше лежали в этом списке как
// будто ещё не построенные фичи с фейковым, ничего не сохраняющим тумблером
// (useState сбрасывался на каждую перезагрузку страницы) — на деле ОБЕ уже
// полностью реализованы и работают для покупателей прямо сейчас
// (`ReviewsSection.tsx`/`useReviews`, `GoogleSignInButton.tsx`), тумблер на
// них никогда ни на что не влиял. Это и было причиной жалобы "пусть
// Google-регистрация будет постоянно активна" — владелец видел переключатель
// в состоянии "выключено" и не мог понять, почему щелчок по нему ничего не
// меняет на сайте. Убрано отсюда — обе показаны ниже как реальный
// живой статус, не как переключаемый модуль. Оставшиеся четыре — честно
// ещё не реализованы, тумблер для них остаётся декоративным превью.
const MODULES = [
  { key: 'qr_codes',       label: 'QR-коды на товарах',  desc: 'Генерация QR-кодов для быстрого доступа к товару в магазине', enabled: false },
  { key: 'delivery',       label: 'Собственная доставка', desc: 'Подключение своей службы доставки вместо стороннего менеджера', enabled: false },
  { key: 'telegram_login', label: 'Вход через Telegram',  desc: 'Авторизация клиентов через Telegram вместо email', enabled: false },
  { key: 'online_payment', label: 'Онлайн оплата',        desc: 'Payme, Click и другие платёжные системы', enabled: false },
]

export default function SettingsView() {
  const [modules, setModules] = useState(MODULES)
  const [tab, setTab] = useState<'modules' | 'theme' | 'languages' | 'general' | 'analytics'>('modules')
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
  const ymId = process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID
  // Тот же источник правды, что реально решает, показывать ли кнопку
  // покупателю — см. GoogleSignInButton.tsx. Специально не вводим
  // отдельный флаг "включено ли в админке", чтобы это поле не могло
  // разойтись с реальным поведением сайта, как разошлось со старым
  // фейковым тумблером.
  const googleConfigured = !!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID

  function toggleModule(key: string) {
    setModules(ms => ms.map(m => m.key === key ? { ...m, enabled: !m.enabled } : m))
  }

  // Вкладка «Оформление» — витрина с афишами наборов, ей нужна ширина;
  // остальные вкладки — узкая колонка.
  return (
    <div className={`${tab === 'theme' ? 'max-w-5xl' : 'max-w-2xl'} space-y-5`}>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {[
          { key: 'modules', label: 'Модули системы' },
          { key: 'theme', label: 'Оформление' },
          { key: 'languages', label: 'Языки' },
          { key: 'general', label: 'Общие' },
          { key: 'analytics', label: 'Статистика' },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as any)}
            className={`px-4 py-2.5 rounded-lg text-base font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
              tab === t.key ? 'bg-[#0A0A0A] text-white' : 'bg-white border-2 border-[#E8E8E8] text-[#767676] hover:border-[#0A0A0A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'modules' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E8E8E8] rounded-lg">
            <div className="px-5 py-4 border-b border-[#E8E8E8]">
              <h3 className="text-base font-semibold text-[#0A0A0A]">Уже работает</h3>
              <p className="text-sm text-[#767676] mt-1">Эти функции доступны покупателям прямо сейчас — их не нужно включать.</p>
            </div>
            <div className="divide-y divide-[#E8E8E8]">
              <div className="px-5 py-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-base font-medium text-[#0A0A0A]">Отзывы покупателей</p>
                  <p className="text-sm text-[#767676] mt-1">Покупатели уже могут оставлять отзывы и оценки товаров на странице товара</p>
                </div>
                <span className="text-sm font-medium bg-green-100 text-green-700 px-3 py-1.5 rounded-full flex-shrink-0">Активно</span>
              </div>
              <div className="px-5 py-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-base font-medium text-[#0A0A0A]">Вход через Google</p>
                  <p className="text-sm text-[#767676] mt-1">
                    {googleConfigured
                      ? 'Кнопка «Войти через Google» уже показывается покупателям при регистрации и входе — дополнительно включать не нужно.'
                      : 'Заработает автоматически, как только в переменных окружения будет указан NEXT_PUBLIC_GOOGLE_CLIENT_ID — переключателя для этого нет и не нужно, это не функция админки.'}
                  </p>
                </div>
                {googleConfigured ? (
                  <span className="text-sm font-medium bg-green-100 text-green-700 px-3 py-1.5 rounded-full flex-shrink-0">Активно</span>
                ) : (
                  <span className="text-sm font-medium bg-amber-100 text-amber-700 px-3 py-1.5 rounded-full flex-shrink-0">Нужен Client ID</span>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E8E8E8] rounded-lg">
            <div className="px-5 py-4 border-b border-[#E8E8E8]">
              <h3 className="text-base font-semibold text-[#0A0A0A]">Ещё не реализовано</h3>
              <p className="text-sm text-[#767676] mt-1">Будущие возможности — переключатель ниже пока ничего не меняет на сайте, это предпросмотр списка.</p>
            </div>
            <div className="divide-y divide-[#E8E8E8]">
              {modules.map(m => (
                <div key={m.key} className="px-5 py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-base font-medium text-[#0A0A0A]">{m.label}</p>
                    <p className="text-sm text-[#767676] mt-1">{m.desc}</p>
                  </div>
                  {/* 27.09.2026: стандартный паттерн Tailwind UI (track
                      w-11 h-6, thumb h-5 w-5, left-0.5, translate-x-5/-0) —
                      раньше здесь было w-14/translate-x-8 без явного left,
                      из-за чего в состоянии "вкл" ползунок вставал
                      несимметрично, ближе к правому краю трека, чем в
                      состоянии "выкл" к левому. Со старой версткой это не
                      выходило за рамки в статике, но было хрупко (держалось
                      на неявном "left:auto = 0" поведении браузера) — эта
                      версия задаёт позицию явно и не может уехать. */}
                  <button
                    onClick={() => toggleModule(m.key)}
                    role="switch"
                    aria-checked={m.enabled}
                    className={`w-11 h-6 rounded-full transition-colors duration-200 relative flex-shrink-0 ${m.enabled ? 'bg-[#0A0A0A]' : 'bg-[#E8E8E8]'}`}
                  >
                    <span className={`absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${m.enabled ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'theme' && <ThemeStudio />}

      {tab === 'languages' && (
        <div className="bg-white border border-[#E8E8E8] rounded-lg">
          <div className="px-5 py-4 border-b border-[#E8E8E8]">
            <h3 className="text-base font-semibold text-[#0A0A0A]">Языки интерфейса</h3>
            <p className="text-sm text-[#767676] mt-1">
              Переводы вводятся вручную при создании или редактировании товара — на каждом из трёх языков отдельным полем.
              Если перевод не заполнен, на сайте отображается русская версия.
            </p>
          </div>
          <div className="divide-y divide-[#E8E8E8]">
            {[
              { code: 'RU', name: 'Русский', flag: '🇷🇺', primary: true },
              { code: 'UZ', name: "O'zbekcha", flag: '🇺🇿', primary: false },
              { code: 'EN', name: 'English', flag: '🇬🇧', primary: false },
            ].map(lang => (
              <div key={lang.code} className="px-5 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{lang.flag}</span>
                  <div>
                    <p className="text-base font-medium text-[#0A0A0A]">{lang.name}</p>
                    {lang.primary && <p className="text-sm text-[#767676]">Язык по умолчанию — используется при отсутствии перевода</p>}
                  </div>
                </div>
                <span className="text-sm font-medium bg-green-100 text-green-700 px-3 py-1.5 rounded-full">Активен</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'general' && (
        <div className="bg-white border border-[#E8E8E8] rounded-lg p-5 space-y-5">
          <div>
            <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Название магазина</label>
            <input defaultValue="Made in Moda" className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors" />
          </div>
          <div>
            <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Контактный телефон</label>
            <input defaultValue="+998 91 681 55 50" className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors" />
          </div>
          <div>
            <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Instagram</label>
            <input defaultValue="@made_in_moda.fergana.sum" className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none transition-colors" />
          </div>
          <div>
            <label className="block text-base font-semibold text-[#0A0A0A] mb-2">Сообщение о доставке (показывается в корзине)</label>
            <textarea
              rows={3}
              defaultValue="Made in Moda delivery service is currently unavailable. After order confirmation, our manager will contact you regarding available delivery options through third-party services."
              className="w-full text-base px-4 py-3 border-2 border-[#E8E8E8] rounded-lg focus:border-[#0A0A0A] focus:outline-none resize-none transition-colors"
            />
          </div>
          <button className="text-base font-semibold px-6 py-3 bg-[#0A0A0A] text-white rounded-lg hover:opacity-85 transition-opacity">
            Сохранить настройки
          </button>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E8E8E8] rounded-lg p-5">
            <h3 className="text-base font-semibold text-[#0A0A0A] mb-2">Что это такое</h3>
            <p className="text-sm text-[#767676] leading-relaxed">
              Показывает, сколько людей заходит на сайт, откуда они приходят
              (Instagram, поиск в интернете, прямая ссылка) и сколько из них
              оформляют заказ. Оба сервиса ниже — бесплатные, без ограничений
              при вашем объёме посетителей.
            </p>
          </div>

          <div className="bg-white border border-[#E8E8E8] rounded-lg p-5">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="text-base font-semibold text-[#0A0A0A]">Яндекс.Метрика</h3>
              {ymId ? (
                <span className="text-sm font-medium bg-green-100 text-green-700 px-3 py-1.5 rounded-full flex-shrink-0">Подключена</span>
              ) : (
                <span className="text-sm font-medium bg-[#F0F0F0] text-[#767676] px-3 py-1.5 rounded-full flex-shrink-0">Не подключена</span>
              )}
            </div>
            {ymId ? (
              <>
                <p className="text-sm text-[#767676] leading-relaxed mb-4">
                  Самый простой отчёт для начала — «Посещаемость». Там два главных
                  числа: <b>«Визиты»</b> — сколько раз зашли на сайт, и
                  <b> «Посетители»</b> — сколько РАЗНЫХ людей это сделали. Чуть ниже
                  на той же странице — откуда они пришли: Instagram, поиск в
                  интернете или прямая ссылка.
                </p>
                <a
                  href={`https://metrika.yandex.ru/dashboard?id=${ymId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-base font-semibold px-6 py-3 bg-[#0A0A0A] text-white rounded-lg hover:opacity-85 transition-opacity"
                >
                  Открыть статистику →
                </a>
              </>
            ) : (
              <p className="text-sm text-[#767676] leading-relaxed">
                Начать стоит с неё — интерфейс проще и на русском языке. Чтобы
                включить: зайдите на <b>metrika.yandex.ru</b>, нажмите «Добавить
                счётчик», укажите адрес сайта и скопируйте номер счётчика.
                Передайте этот номер тому, кто технически обслуживает сайт —
                он добавляется один раз при следующем обновлении.
              </p>
            )}
          </div>

          <div className="bg-white border border-[#E8E8E8] rounded-lg p-5">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="text-base font-semibold text-[#0A0A0A]">Google Analytics</h3>
              {gaId ? (
                <span className="text-sm font-medium bg-green-100 text-green-700 px-3 py-1.5 rounded-full flex-shrink-0">Подключена</span>
              ) : (
                <span className="text-sm font-medium bg-[#F0F0F0] text-[#767676] px-3 py-1.5 rounded-full flex-shrink-0">Не подключена</span>
              )}
            </div>
            {gaId ? (
              <>
                <p className="text-sm text-[#767676] leading-relaxed mb-4">
                  Более подробный сервис — пригодится позже, когда захотите
                  глубже разобраться в источниках посетителей. Для начала
                  достаточно Яндекс.Метрики выше.
                </p>
                <a
                  href="https://analytics.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-base font-semibold px-6 py-3 bg-white border-2 border-[#0A0A0A] text-[#0A0A0A] rounded-lg hover:bg-[#0A0A0A] hover:text-white transition-colors"
                >
                  Открыть Google Analytics →
                </a>
              </>
            ) : (
              <p className="text-sm text-[#767676] leading-relaxed">
                Необязательно на первое время — Яндекс.Метрики выше достаточно.
                Чтобы включить позже: зайдите на <b>analytics.google.com</b>,
                создайте ресурс для сайта и скопируйте «Measurement ID» (вид
                G-XXXXXXXXXX) — так же передайте тому, кто обслуживает сайт.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
