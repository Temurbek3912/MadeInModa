'use client'
import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { FORBIDDEN_EVENT, markSessionExpired, type ForbiddenDetail } from '@/lib/sessionEvents'
import { readAccessTokenClaims, type AccessTokenClaims } from '@/lib/jwtClaims'

/**
 * 24.10.2026 — админка САМА объясняет, почему сервер ответил 403.
 *
 * Зачем. Владелец три раза присылал скриншоты консоли с красными
 * `403 (Forbidden)` на заказах/сотрудниках/продажах. В консоли виден только
 * статус, а у бэкенда два РАЗНЫХ 403 (см. `CLAUDE.md`, «два вида 403»):
 *   - «Not authenticated» — токена нет вообще (потерянная сессия — её с
 *     23.10 `httpClient` лечит сам, выбрасывая на экран входа);
 *   - «Недостаточно прав: требуется '…'» — токен есть, но у него нет прав.
 * Второй случай клиент починить не может, зато может ПОКАЗАТЬ причину и
 * дать человеку понятное действие, вместо того чтобы он гадал по консоли.
 *
 * Что показывает: ответ сервера дословно, затем сверку трёх вещей — кем
 * сохранён вход в браузере, что на самом деле записано в токене, и вывод на
 * обычном языке. Плюс адрес сервера и «наш ли это ответ» (вторая правка 24.10):
 * сервер магазина отвечает на любой отказ в своём формате `{"error": {"code"}}`,
 * а ответ без него значит, что по этому адресу сидит другая программа/прокси —
 * тогда разбор токена и прав не нужен, причина в адресе. Ничего не делает сама (никакого автоматического выхода: это
 * ломало бы работу при одном случайном отказе, например сотруднику без прав
 * на «Сотрудников»), только предлагает кнопку «Выйти и войти заново».
 *
 * Антидребезг: заказы опрашиваются каждые 20 с, то есть отказы приходят снова
 * и снова, причём с РАЗНЫМ текстом (на каждый раздел своё право: orders.view,
 * employees.view…). Поэтому отказы копятся по пути запроса — один баннер, а
 * не по баннеру на каждое сообщение; закрытый пользователем баннер не
 * возвращается до перезагрузки страницы (проверено в браузере 24.10: версия,
 * где закрытие запоминалось по тексту сообщения, оживала на следующем опросе).
 */
export default function AdminForbiddenBanner() {
  const { user, logout } = useAuth()
  const [denied, setDenied] = useState<ForbiddenDetail[]>([])
  const [claims, setClaims] = useState<AccessTokenClaims | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onForbidden = (e: Event) => {
      const next = (e as CustomEvent<ForbiddenDetail>).detail
      if (!next) return
      setClaims(readAccessTokenClaims())
      setDenied((prev) => (prev.some((d) => d.path === next.path) ? prev : [...prev, next]))
    }
    window.addEventListener(FORBIDDEN_EVENT, onForbidden)
    return () => window.removeEventListener(FORBIDDEN_EVENT, onForbidden)
  }, [])

  if (denied.length === 0 || dismissed) return null
  // Чужой ответ (не в формате нашего backend'а) важнее остальных: пока на
  // запросы отвечает не тот сервер, разбирать токен и права бессмысленно.
  const detail = denied.find((d) => !d.fromBackend) ?? denied[0]
  const otherPaths = denied.filter((d) => d !== detail).map((d) => d.path)

  // Невозможное состояние: роль «владелец» без признака владельца. Так выглядит
  // сессия, выданная backend'ом до исправления 16.10 (или вход владельца через
  // форму сотрудника на старом backend'е): токен без прав, а сайт думает, что
  // человек — владелец.
  const tokenOwnerWithoutRights = claims?.role === 'owner' && !claims.isOwner
  const sessionOwnerWithoutRights = user?.role === 'owner' && !user.isOwner
  const brokenOwner = tokenOwnerWithoutRights || sessionOwnerWithoutRights
  const isOwnerSession = !!user && (user.isOwner || user.role === 'owner')

  let reason: string
  if (!detail.fromBackend) {
    // Наш backend отвечает на любой отказ в своём формате {"error": {"code", …}}.
    // Ответ без него — не от магазина: другая программа на этом адресе/порту,
    // прокси, антивирус. Токен и права тут ни при чём.
    reason =
      'Этот отказ пришёл не от сервера магазина: в ответе нет формата ошибок Made in Moda. ' +
      `Скорее всего, по адресу ${detail.apiBase} отвечает другая программа (занят порт сервера), прокси или антивирус. ` +
      `Откройте в браузере ${detail.apiBase}/health — должно быть {"status":"ok",…}. ` +
      'Если там что-то другое — остановите лишнюю программу и перезапустите сервер магазина.'
  } else if (brokenOwner) {
    reason =
      'Вход владельца оформлен без прав владельца: сервер выдал токен без разрешений. ' +
      'Нажмите «Выйти и войти заново» и войдите через «Вход для владельца». ' +
      'Если после этого отказ повторяется — сервер запущен на старой версии: ' +
      'обновите его командой docker compose up -d --build.'
  } else if (claims && claims.isOwner) {
    // Сервер магазина токен владельца пропускает всегда (is_owner обходит любую
    // проверку прав), так что этого отказа быть не должно. Причину не угадываем.
    reason =
      'Токен владельца в порядке, а сервер всё равно отказывает — так быть не должно: ' +
      'сервер магазина пропускает токен владельца всегда. Причина не установлена. ' +
      'Обновите сервер командой docker compose up -d --build и войдите заново; ' +
      'если отказ повторяется — передайте разработчику скриншот этой плашки целиком.'
  } else if (claims && claims.role) {
    reason =
      `Вы вошли как сотрудник (роль «${claims.role}»), и у этой роли нет доступа к этому разделу. ` +
      'Если вы владелец — выйдите и войдите через «Вход для владельца».'
  } else {
    reason =
      'Не удалось прочитать данные текущего входа. ' +
      'Выйдите и войдите заново; если отказ повторяется — обратитесь к разработчику, указав текст выше.'
  }

  // Переход на форму входа делает не эта кнопка, а AdminGuard: как только
  // сохранённый пользователь сброшен, он сам отправляет на форму входа, а
  // вторая навигация отсюда гонялась бы с ним (проигрывал бы владелец —
  // попадал на вход сотрудников). Поэтому лишь помечаем, КТО выходит, чтобы
  // AdminGuard выбрал правильную форму (тот же механизм, что у потерянной сессии).
  const handleRelogin = async () => {
    setBusy(true)
    markSessionExpired(isOwnerSession ? 'owner' : 'employee')
    try {
      await logout()
    } catch {
      setBusy(false)
    }
  }

  return (
    <div
      role="alert"
      className="mb-4 sm:mb-6 border border-[#E6D5A8] bg-[#FBF5E6] text-[#5A4A1E] px-4 py-3 text-xs leading-relaxed"
    >
      <div className="flex items-start justify-between gap-4">
        <p className="font-medium text-sm">Сервер отказал в доступе (403)</p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Закрыть"
          className="shrink-0 -mt-1 -mr-1 px-2 py-1 text-base leading-none hover:opacity-70"
        >
          ×
        </button>
      </div>

      <p className="mt-1">
        <span className="opacity-70">Ответ сервера на </span>
        <code className="font-mono">{detail.path}</code>
        <span className="opacity-70">: </span>
        «{detail.message}»
        {otherPaths.length > 0 && (
          <span className="opacity-70"> · отказы также: {otherPaths.join(', ')}</span>
        )}
      </p>

      <p className="mt-2">{reason}</p>

      <p className="mt-2 opacity-70">
        Сохранённый вход: {user ? `${user.role}${user.isOwner ? ', владелец' : ''}` : 'нет'}
        {' · '}
        В токене: {claims ? `${claims.role ?? '?'}, ${claims.isOwner ? 'владелец' : 'не владелец'}, прав: ${claims.permissionsCount}` : 'не прочитан'}
        {' · '}
        Сервер: {detail.apiBase}
        {' · '}
        Код ответа: {detail.code ?? 'нет (не наш формат)'}
      </p>

      <div className="mt-3">
        <button
          type="button"
          onClick={handleRelogin}
          disabled={busy}
          className="px-4 py-2 bg-[#0A0A0A] text-white text-2xs tracking-wider uppercase hover:opacity-85 disabled:opacity-50"
        >
          Выйти и войти заново
        </button>
      </div>
    </div>
  )
}
