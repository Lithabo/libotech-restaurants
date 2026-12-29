import pg from 'pg';
import { expect, it } from 'vitest';
import { withTenant } from '@/lib/db';
import { isPractice, keepPractising } from '@/lib/practice';
import { sales } from '@/lib/sales';

const owner = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });
const make = async (id: string, slug: string) => { await owner.query(`INSERT INTO "Tenant" ("id","slug","name","kind","theme","state","heroTitle","heroText","address","phone","email") VALUES ($1,$2,$2,'Chicken takeaway','crisp','PENDING','','','','','x@x.co')`, [id, slug]); return { id, slug, kind: 'Chicken takeaway', theme: 'crisp' }; };
const count = (id: string) => withTenant(id, async (tx) => ({ orders: await tx.order.count(), meals: await tx.menuItem.count(), live: await tx.order.count({ where: { status: { in: ['RECEIVED', 'ACCEPTED', 'READY', 'ON_THE_ROAD'] } } }), messages: await tx.notification.count(), reach: await tx.order.count({ where: { OR: [{ email: { not: '' } }, { phone: { not: '' } }, { whatsappOptIn: true }] } }) }));

it('fills the practice kitchen once, keeps it busy, and sends nothing', async () => {
  const t = await make('practice', 'test-kitchen'), noon = new Date('2027-01-05T10:30:00Z');
  await Promise.all([keepPractising(t, noon), keepPractising(t, noon)]);
  await keepPractising(t, noon);
  const a = await count(t.id);
  expect(a).toMatchObject({ meals: 13, live: 9, messages: 0, reach: 0 });
  expect(a.orders).toBeGreaterThan(900);
  const month = await withTenant(t.id, (tx) => sales(tx, 'month', noon));
  expect(month.bars.filter((b) => b.cents > 0).length).toBeGreaterThanOrEqual(29);
  // The next day: yesterday's orders are finished, the gap is filled and the menu is left alone.
  await keepPractising(t, new Date(noon.getTime() + 86_400_000));
  const b = await count(t.id);
  expect(b).toMatchObject({ meals: 13, live: 9, messages: 0, reach: 0 });
  expect(b.orders).toBeGreaterThan(a.orders + 20);
});

it('never touches a real kitchen', async () => {
  const t = await make('real-one', 'someone-real');
  expect(isPractice(t)).toBe(false);
  await keepPractising(t);
  expect(await count(t.id)).toMatchObject({ orders: 0, meals: 0 });
});
