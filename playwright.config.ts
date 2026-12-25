import { defineConfig } from '@playwright/test';

const port = 3100;
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, workers: 1, fullyParallel: false, retries: 0, reporter: [['list']],
  expect: { timeout: 12_000 },
  use: { baseURL: `http://halfpast.localhost:${port}`, trace: 'retain-on-failure', launchOptions: { executablePath: process.env.CHROME_PATH } },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 } }, testMatch: /order|look|motion/ },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npm run db:reset && npx next start -p ${port}`, url: `http://localhost:${port}`, timeout: 180_000, reuseExistingServer: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://platform_app:app@localhost:5432/platform_test',
      MIGRATE_DATABASE_URL: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test',
      SECRETS_KEY: '1'.repeat(64), CRON_SECRET: 'test-cron', DEMO_MODE: '1', DEFAULT_TENANT: 'halfpast',
    },
  },
});
