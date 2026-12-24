import { execFileSync } from 'node:child_process';

export default function setup() {
  execFileSync('npx', ['tsx', 'scripts/migrate.ts', '--reset'], {
    stdio: 'inherit',
    env: {
      ...process.env, DEMO_MODE: '1',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://platform_app:app@localhost:5432/platform_test',
      MIGRATE_DATABASE_URL: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test',
    },
  });
}
