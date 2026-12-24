// Applies prisma/migrations in order, once each, and gives the app user its password.
// Unlike "prisma migrate", it needs no engine download. Usage: npm run db:migrate
import 'dotenv/config';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import pg from 'pg';

const owner = process.env.MIGRATE_DATABASE_URL;
const app = new URL(process.env.DATABASE_URL ?? '');
if (!owner) throw new Error('Set MIGRATE_DATABASE_URL in .env');

const c = new pg.Client({ connectionString: owner });
await c.connect();
if (process.argv.includes('--reset')) {
  if (process.env.DEMO_MODE !== '1') throw new Error('Reset is only allowed with DEMO_MODE=1');
  await c.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
}
await c.query('CREATE TABLE IF NOT EXISTS "_migrations" (name TEXT PRIMARY KEY, checksum TEXT NOT NULL, at TIMESTAMPTZ DEFAULT now())');
const root = new URL('../prisma/migrations/', import.meta.url);
for (const name of readdirSync(root).sort()) {
  const sql = readFileSync(new URL(`${name}/migration.sql`, root), 'utf8');
  const checksum = createHash('sha256').update(sql).digest('hex');
  const done = await c.query('SELECT checksum FROM "_migrations" WHERE name = $1', [name]);
  if (done.rowCount) {
    if (done.rows[0].checksum !== checksum) throw new Error(`${name} changed after it was applied. Add a new migration instead.`);
    continue;
  }
  await c.query('BEGIN');
  try {
    await c.query(sql);
    await c.query('INSERT INTO "_migrations" (name, checksum) VALUES ($1, $2)', [name, checksum]);
    await c.query('COMMIT');
    console.log(`Applied ${name}`);
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  }
}
if (app.username !== 'platform_app') throw new Error('DATABASE_URL must use the platform_app user, or restaurants are not kept apart');
await c.query(`ALTER ROLE platform_app LOGIN PASSWORD ${c.escapeLiteral(decodeURIComponent(app.password))}`);
await c.end();
console.log('Database is up to date');
