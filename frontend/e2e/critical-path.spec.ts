import { test, expect } from '@playwright/test'

/**
 * 2026-07, фаза 3 бэклога, п.12: хотя бы один e2e-тест на критичный путь,
 * чтобы регрессии вроде "поиск не работает" или "/account не работает"
 * (обе реально были найдены в этом проекте) не появлялись снова незаметно.
 *
 * Каждый шаг проверяет конкретный фикс из бэклога:
 * - поиск в шапке → переход с ?q=          (фаза 1, п.1)
 * - карточка товара → страница товара       (существующий флоу)
 * - выбор размера/цвета → добавление в корзину → чекаут → подтверждение
 *
 * Селекторы: там, где в разметке уже не было test-id, они добавлены прямо
 * в компонент (data-testid="size-option"/"color-option"/"add-to-cart-button"
 * в ProductPageClient.tsx) — чисто аддитивно, не меняет рендер/поведение.
 * Тексты кнопок сверены построчно с src/lib/i18n.ts, а не угаданы.
 *
 * Названия товаров из seed-каталога НЕ хардкодятся (кроме перехода в
 * каталог) — сначала находим РЕАЛЬНЫЙ первый товар, устойчиво к тому, что
 * seed-данные могут поменяться.
 */
test('поиск → товар → корзина → чекаут', async ({ page }) => {
  // 31.10.2026: баннер согласия на cookie (`fixed bottom-0`) перекрывал кнопки внизу и тест
  // упирался в «subtree intercepts pointer events» — заранее «отклоняем» его, как это делает посетитель.
  await page.addInitScript(() => localStorage.setItem('cookie-consent', 'declined'))

  // --- 1. Поиск в шапке (фаза 1, п.1) ---
  await page.goto('/ru')
  // 31.10.2026: у «Поиск» два элемента с одной подписью (значок в шапке и кнопка отправки формы
  // поиска) — без `.first()` strict mode падал ещё до страницы товара. Нужен значок в шапке (первый).
  await page.getByLabel('Поиск').first().click()
  await page.getByPlaceholder('Поиск...').fill('платье')
  await page.getByPlaceholder('Поиск...').press('Enter')
  await expect(page).toHaveURL(/\/ru\/catalog\?q=/)

  // --- 2. Открыть реальный товар из каталога (не завязано на конкретное seed-название) ---
  await page.goto('/ru/catalog')
  const firstProductLink = page.locator('a[href*="/ru/product/"]').first()
  await expect(firstProductLink).toBeVisible({ timeout: 15_000 })
  await firstProductLink.click()
  await expect(page).toHaveURL(/\/ru\/product\//)

  // --- 3. Выбрать цвет (если есть) и обязательно размер — без этого добавить нельзя (сетка размер×цвет) ---
  const colorOptions = page.getByTestId('color-option')
  if (await colorOptions.count() > 0) {
    await colorOptions.first().click()
  }
  // data-testid стоит на всех кнопках размера, но disabled (нет в наличии) клик не примет —
  // явно берём первую активную.
  await page.getByTestId('size-option').and(page.locator(':not([disabled])')).first().click()

  // --- 4. Добавить в корзину (реальный текст — "В корзину", сверено с i18n.ts) ---
  const addToCartButton = page.getByTestId('add-to-cart-button')
  await addToCartButton.click()
  await expect(addToCartButton).toHaveText(/добавлено/i)

  // --- 5. Открыть корзину → перейти к оформлению (t.cart.checkout = "Оформить заказ") ---
  await page.getByLabel('Корзина').click()
  await page.getByRole('link', { name: 'Оформить заказ' }).click()
  await expect(page).toHaveURL(/\/ru\/checkout/)

  // --- 6. Заполнить и отправить форму чекаута ---
  // Поля не связаны через <label for> с input (визуальная, не программная связь) —
  // раньше здесь был позиционный селектор `input[type="text"]`, но
  // 2026-08-05 в ту же форму добавили структурированный адрес доставки
  // (deliveryCity/Street/Building/Apartment — тоже type="text"), из-за
  // чего позиционный селектор стал резолвиться в несколько элементов и
  // падать в strict mode. data-testid добавлены прямо в разметку
  // (CheckoutPageClient.tsx) — тот же паттерн, что уже был у
  // size-option/color-option/add-to-cart-button.
  // 31.10.2026: `form` без уточнения — это форма поиска в шапке (она теперь всегда в разметке), а не чекаут.
  const form = page.locator('form:has([data-testid="checkout-name"])')
  await form.getByTestId('checkout-name').fill('Тест Тестов')
  await form.getByTestId('checkout-email').fill('test@example.com')
  await form.getByTestId('checkout-phone').fill('+998901234567')
  // Город/улица/дом обязательны в форме чекаута — без них submit не пройдёт.
  await form.getByTestId('delivery-city').fill('Фергана')
  await form.getByTestId('delivery-street').fill('Мустакиллик')
  await form.getByTestId('delivery-building').fill('12')
  // t.checkout.submit = "Подтвердить заказ" (сверено с i18n.ts)
  await form.getByRole('button', { name: 'Подтвердить заказ' }).click()

  // --- 7. Подтверждение заказа ---
  await expect(page.getByRole('heading', { name: 'Заказ принят!' })).toBeVisible({ timeout: 10_000 })
})
