'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useEffect, useState, useCallback } from 'react'
import type { CartItem } from '@/core/domain'
import { CartService, type ResolvedCartLine } from '@/core/services/CartService'

/**
 * Zustand здесь хранит ИСКЛЮЧИТЕЛЬНО UI-состояние: какие productId/variantId
 * лежат в корзине и в каком количестве. Никакой бизнес-логики (расчёт суммы,
 * проверка наличия) внутри стора нет — это делегировано CartService,
 * который дёргает актуальные данные о товаре через repository.
 */
interface CartUIState {
  items: CartItem[]
  add: (productId: string, variantId: string) => void
  remove: (itemId: string) => void
  updateQuantity: (itemId: string, quantity: number) => void
  clear: () => void
}

const useCartUIStore = create<CartUIState>()(
  persist(
    (set) => ({
      items: [],

      add: (productId, variantId) =>
        set((state) => {
          const existing = state.items.find(i => i.productId === productId && i.variantId === variantId)
          if (existing) {
            return {
              items: state.items.map(i => i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i),
            }
          }
          const newItem: CartItem = {
            id: `${productId}-${variantId}`,
            productId, variantId, quantity: 1, addedAt: new Date().toISOString(),
          }
          return { items: [...state.items, newItem] }
        }),

      remove: (itemId) => set((state) => ({ items: state.items.filter(i => i.id !== itemId) })),

      updateQuantity: (itemId, quantity) =>
        set((state) => ({ items: state.items.map(i => i.id === itemId ? { ...i, quantity } : i) })),

      clear: () => set({ items: [] }),
    }),
    { name: 'moda_cart_ui' }
  )
)

/**
 * Только «что лежит в корзине» — БЕЗ запросов к backend. Для тех, кому нужны счётчик или
 * `add` (бейдж в шапке, кнопка «В корзину»).
 *
 * 01.11.2026: раньше шапка и страница товара брали `useCart()` целиком ради `count`/`add`, а он
 * на каждый свой экземпляр загружает с backend каждый товар из корзины (`CartService.resolve`):
 * при корзине из 3 позиций — 6 лишних запросов на любой странице и 9 на странице товара
 * (шапка + выдвижная корзина + страница). Цену/наличие/фото показывает только корзина и оформление — им `useCart()`.
 */
export function useCartItems() {
  const { items, add, remove, updateQuantity, clear } = useCartUIStore()
  const count = CartService.calculateCount(items)
  return { items, count, add, remove, updateQuantity, clear }
}

/**
 * Хук для тех, кому нужны и цена/наличие/фото. Объединяет UI-состояние
 * (что лежит в корзине) с актуальными данными о товаре (цена, наличие, фото) —
 * последнее всегда живое, через CartService, а не замороженное в localStorage.
 *
 * `enabled = false` — позиции с backend НЕ загружаются (выдвижная корзина, пока её ни разу не открыли:
 * покупатель с непустой корзиной иначе платил бы N запросами на каждой странице ради невидимого списка).
 * Пока не загружено, `isLoading` остаётся `true` — при открытии сразу видно «Загрузка…», а не «Корзина пуста».
 */
export function useCart(enabled = true) {
  const { items, add, remove, updateQuantity, clear } = useCartItems()
  const [lines, setLines] = useState<ResolvedCartLine[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!enabled) return
    let mounted = true
    setIsLoading(true)
    CartService.resolve(items).then(resolved => {
      if (mounted) {
        setLines(resolved)
        setIsLoading(false)
      }
    })
    return () => { mounted = false }
  }, [items, enabled])

  const total = CartService.calculateTotal(lines)
  const count = CartService.calculateCount(items)

  return { items, lines, isLoading, total, count, add, remove, updateQuantity, clear }
}
