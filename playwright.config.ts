import { defineConfig } from '@playwright/test'
import { launchOptions } from './scripts/browser.mjs'

const baseURL = 'http://localhost:5173'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 8000 },
  reporter: 'list',
  use: {
    baseURL,
    launchOptions,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'pnpm dev', url: baseURL, reuseExistingServer: true, timeout: 45_000 },
})
