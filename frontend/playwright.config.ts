import { defineConfig, devices } from '@playwright/test'

/**
 * 2026-07, фаза 3 бэклога, п.12: хотя бы один e2e-тест на критичный путь.
 *
 * Намеренно против NEXT_PUBLIC_REPO_MODE=local (см. webServer ниже), а не
 * против реального backend — тест должен уметь запускаться где угодно
 * (в том числе в CI) одной командой, без поднятия Postgres/Redis/FastAPI.
 * Тестирует именно frontend-поведение (поиск → товар → корзина → чекаут),
 * а не бизнес-логику backend — та уже покрыта 170+ pytest-тестами.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev -- -p 3100',
    url: 'http://localhost:3100',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      NEXT_PUBLIC_REPO_MODE: 'local',
    },
  },
})
