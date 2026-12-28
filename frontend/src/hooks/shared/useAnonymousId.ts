'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * До появления настоящей регистрации покупателей используем анонимный
 * device-scoped идентификатор — он живёт в localStorage и используется
 * как customerId (избранное, отзывы). После подключения backend с
 * настоящими аккаунтами этот id заменяется на customer.id из сессии,
 * а сигнатуры сервисов (FavoriteService, ReviewService) не меняются —
 * они уже принимают customerId как обычную строку.
 *
 * Backend типизирует customer_id как строгий UUID, поэтому id обязан
 * быть валидным UUID — иначе запрос отклоняется на входе с 422.
 */
interface AnonymousIdState {
  anonymousId: string
}

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function generateId(): string {
  return crypto.randomUUID()
}

export const useAnonymousId = create<AnonymousIdState>()(
  persist(
    () => ({ anonymousId: generateId() }),
    {
      name: 'moda_anonymous_id',
      // Версия 1: id обязан быть валидным UUID (см. комментарий выше).
      // У части пользователей в localStorage уже мог сохраниться id
      // старого формата (`anon_${Date.now()}_${random}`), который
      // backend не принимает — migrate заменяет такой id на новый,
      // а не оставляет его persisted-состоянием навсегда.
      version: 1,
      migrate: (persistedState) => {
        const state = persistedState as Partial<AnonymousIdState> | undefined
        if (state?.anonymousId && UUID_V4_RE.test(state.anonymousId)) {
          return state as AnonymousIdState
        }
        return { anonymousId: generateId() }
      },
    }
  )
)

/**
 * 05.11.2026: ИСПРАВЛЕНИЕ СТАРОЙ ОШИБКИ — id устройства не сохранялся вообще. `persist` из zustand 4.x записывает
 * значение в `localStorage` только при изменении состояния, а у этого стора нет ни одного `set`: если в хранилище
 * ещё ничего нет, сгенерированный выше id жил только в памяти страницы, и при КАЖДОЙ загрузке рождался новый.
 * Для покупателя без входа это значило: избранное, отмеченное на одной странице, после перезагрузки пропадало
 * (список запрашивался уже под новым id и приходил пустым), а «мои» отзывы переставали считаться его собственными.
 * Заметно это не было, пока сайт смотрели в одном непрерывном сеансе. Одна запись после создания стора закрепляет id.
 * (Только в браузере: на сервере `localStorage` нет.)
 */
if (typeof window !== 'undefined') {
  useAnonymousId.setState({ anonymousId: useAnonymousId.getState().anonymousId })
}
