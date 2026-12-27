import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 20_000,
  expect: { timeout: 4_000 },
  reporter: process.env.CI ? 'github' : 'line',
  use: {
    baseURL: 'http://localhost:4173/app-palestra/',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    actionTimeout: 4_000,
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
  },
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4173/app-palestra/',
    reuseExistingServer: false,
  },
});
