// Fills the private test version with practice kitchens on every build. Does nothing anywhere else.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (process.env.VERCEL_ENV === 'preview' && process.env.TEST_SITE === '1' && process.env.DEMO_MODE === '1') {
  const run = (...a: string[]) => execFileSync('npx', ['tsx', ...a], { stdio: 'inherit' });
  execFileSync('npx', ['prisma', 'generate'], { stdio: 'inherit' });
  run('scripts/migrate.ts', '--reset');
  run('scripts/seed.ts');
  if (existsSync('assets/kitchens/zipnaz')) run('scripts/seed-zipnaz.ts');
}
