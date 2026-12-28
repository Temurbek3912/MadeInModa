'use client'
import { useCallback, useState } from 'react'
import { useAsync } from './shared/useAsync'
import { OrderService } from '@/core/services'
import { firstValidationMessage } from '@/core/repositories/api/httpClient'
import type { Locale, Order, OrderStatus } from '@/core/domain'
import type { OrderCreateInput } from '@/core/repositories/interfaces'

export function useOrders() {
  return useAsync(() => OrderService.list(), [])
}

/**
 * 2026-07: реальная история заказов для вошедшего покупателя (в отличие от
 * useOrderTracking выше — не требует ручного ввода номера/телефона).
 * Пустой массив и для гостя, и в local/демо-режиме (см. докстринги
 * ApiOrderRepository.listForCustomer/LocalOrderRepository.listForCustomer) —
 * компонент сам решает, что показать при customer === null (см. AccountPageClient.tsx).
 */
export function useMyOrders(customerId: string | null) {
  return useAsync(() => customerId ? OrderService.listForCustomer() : Promise.resolve([]), [customerId])
}

/**
 * Гостевое отслеживание заказа (2026-07, фаза 1 п.3) — backend уже полностью
 * готов (`GET /orders/track`), здесь только состояние формы. `order === null`
 * после поиска — валидный ответ "не найдено" (неверный номер ИЛИ телефон,
 * backend намеренно не различает эти два случая — см. IOrderRepository.ts),
 * это не то же самое, что `error` (сетевая ошибка/превышен лимit попыток).
 */
export function useOrderTracking() {
  const [order, setOrder] = useState<Order | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searched, setSearched] = useState(false)

  const track = useCallback(async (orderNumber: string, phone: string, locale: Locale) => {
    setIsSearching(true)
    setError(null)
    try {
      const result = await OrderService.track(orderNumber.trim(), phone.trim(), locale)
      setOrder(result)
      setSearched(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить запрос')
      setOrder(null)
    } finally {
      setIsSearching(false)
    }
  }, [])

  const reset = useCallback(() => {
    setOrder(null)
    setError(null)
    setSearched(false)
  }, [])

  return { order, isSearching, error, searched, track, reset }
}

export function useCreateOrder() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const createOrder = useCallback(async (input: OrderCreateInput) => {
    setIsSubmitting(true)
    setError(null)
    try {
      const order = await OrderService.create(input)
      setIsSubmitting(false)
      return order
    } catch (err) {
      const message = firstValidationMessage(err) ?? (err instanceof Error ? err.message : 'Не удалось оформить заказ')
      setError(message)
      setIsSubmitting(false)
      throw err
    }
  }, [])

  return { createOrder, isSubmitting, error }
}

export function useUpdateOrderStatus() {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateStatus = useCallback(async (id: string, status: OrderStatus) => {
    setIsSubmitting(true)
    const order = await OrderService.updateStatus(id, status)
    setIsSubmitting(false)
    return order
  }, [])

  return { updateStatus, isSubmitting, getNextPossibleStatuses: OrderService.getNextPossibleStatuses }
}

/**
 * 2026-08-01: PATCH /orders/{id}/mark-paid уже существовал на backend (см.
 * докстринг эндпоинта — наложенный платёж подтверждается сотрудником
 * вручную), но ни один компонент его не вызывал — фиксировать оплату было
 * физически нечем в интерфейсе.
 */
export function useMarkOrderPaid() {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const markAsPaid = useCallback(async (id: string) => {
    setIsSubmitting(true)
    try {
      return await OrderService.markAsPaid(id)
    } finally {
      setIsSubmitting(false)
    }
  }, [])

  return { markAsPaid, isSubmitting }
}

/**
 * 2026-08-11, Telegram-интеграция: см. докстринг IOrderRepository.markAsDispatched.
 * Тот же паттерн, что и useMarkOrderPaid выше.
 */
export function useMarkOrderDispatched() {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const markAsDispatched = useCallback(async (id: string) => {
    setIsSubmitting(true)
    try {
      return await OrderService.markAsDispatched(id)
    } finally {
      setIsSubmitting(false)
    }
  }, [])

  return { markAsDispatched, isSubmitting }
}
