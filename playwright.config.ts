import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3214'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 65000,
  expect: { timeout: 11000 },
  reporter: 'list',
  workers: 2,
  fullyParallel: true,
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
    viewport: { width: 1366, height: 820 },
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: 'npm run start -- -H 127.0.0.1 -p 3214',
        url: baseURL,
        reuseExistingServer: false,
        timeout: 60000,
      },
})
