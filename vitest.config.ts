import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { 'server-only': fileURLToPath(new URL('./node_modules/server-only/empty.js', import.meta.url)), '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['tests/**/*.test.ts'], globalSetup: './tests/setup-db.ts', fileParallelism: false, testTimeout: 20000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://platform_app:app@localhost:5432/platform_test',
      SECRETS_KEY: '0'.repeat(64), DEMO_MODE: '1',
    } },
});
