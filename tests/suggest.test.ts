import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { withTenant } from '@/lib/db';
import { choose, pairs, suggest, type Suggest } from '@/lib/suggest';

const owner = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });
let n = 0;
const sold = (t: string, meals: string[], more: { status?: 'COMPLETED' | 'DECLINED'; paidAt?: Date; customerId?: string } = {}) => withTenant(t, (tx) => tx.order.create({ data: {
  tenantId: t, number: ++n, token: `sug-${n}`, type: 'COLLECTION', status: 'COMPLETED', name: 'A', phone: '', email: '', subtotalCents: 1, totalCents: 1, vatCents: 0, paidAt: new Date(), ...more,
  items: { create: meals.map((id) => ({ tenantId: t, menuItemId: id, name: id, qty: 1, unitCents: 1, lineCents: 1, optionIds: [], options: [] })) } } }));

beforeAll(async () => {
  for (const id of ['sug', 'sug2']) await owner.query(`INSERT INTO "Tenant" ("id","slug","name","heroTitle","heroText","address","phone","email") VALUES ($1,$1,$1,'','','','','x@x.co')`, [id]);
  for (let i = 0; i < 4; i++) await sold('sug', ['burger', 'chips', 'cola']);
  for (let i = 0; i < 6; i++) await sold('sug', ['cola']);
  await sold('sug', ['burger', 'salad']);
  await sold('sug', ['burger', 'salad']);
  for (let i = 0; i < 5; i++) { await sold('sug', ['burger', 'pie'], { status: 'DECLINED' }); await sold('sug', ['burger', 'soup'], { paidAt: new Date(Date.now() - 120 * 86_400_000) }); await sold('sug2', ['burger', 'secret']); }
});

describe('what goes with what', () => {
  it('learns from recent orders of this shop only, and ignores chance, declined and old ones', async () => {
    const p = await withTenant('sug', (tx) => pairs(tx));
    // Cola is in many orders without a burger, so chips say more about a burger.
    expect(p.burger!.map((x) => x.id)).toEqual(['chips', 'cola']);
    expect(JSON.stringify(p)).not.toMatch(/salad|pie|soup|secret/);
  });
  it('knows a signed-in customer\'s own meals and nobody else\'s', async () => {
    const c = await withTenant('sug', (tx) => tx.customer.create({ data: { tenantId: 'sug', email: 'me@example.com' } }));
    await sold('sug', ['samoosa'], { customerId: c.id });
    expect((await withTenant('sug', (tx) => suggest(tx, 'sug', c.id))).mine).toEqual(['samoosa']);
    expect((await withTenant('sug', (tx) => suggest(tx, 'sug'))).mine).toEqual([]);
  });
});

describe('choosing', () => {
  const meals = [['burger', 'mains'], ['steak', 'mains'], ['chips', 'sides'], ['slaw', 'sides'], ['cola', 'drinks'], ['gone', 'drinks']].map(([id, section]) => ({ id: id!, section: section!, available: id !== 'gone' }));
  const s: Suggest = { pairs: { burger: [{ id: 'gone', score: 0.9 }, { id: 'chips', score: 0.6 }, { id: 'cola', score: 0.3 }] }, popular: ['steak', 'cola', 'slaw'], mine: [] };
  it('offers nothing beside an empty docket', () => expect(choose([], meals, s)).toEqual([]));
  it('leaves out what is sold out or already on the docket', () => expect(choose(['burger', 'chips'], meals, s)).toEqual(['cola']));
  it('fills gaps with best sellers of another kind, never more of the same', () => expect(choose(['burger'], meals, s)).toEqual(['chips', 'cola', 'slaw']));
  it('moves up what this customer usually has', () => expect(choose(['burger'], meals, s, ['slaw', 'cola'])).toEqual(['chips', 'cola', 'slaw']));
  it('works for a new shop with no orders', () => expect(choose(['burger'], meals, { pairs: {}, popular: [], mine: [] })).toEqual([]));
});
