import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { db, withTenant } from '@/lib/db';
import { placeOrder } from '@/lib/orders';

const owner = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });
const make = async (slug: string) => {
  const id = (await db.$queryRaw<{ id: string }[]>`SELECT kitchen_apply(${slug}, ${`${slug}.test`}, ${slug}, 'Takeaway', 'one', 'docket', 'Here', '0820000000', ${`${slug}@example.com`}, 'Boss', 'hash') AS id`)[0]!.id;
  await withTenant(id, async (tx) => {
    await tx.openingHours.updateMany({ data: { opens: 0, closes: 1440 } });
    await tx.deliveryZone.create({ data: { tenantId: id, name: 'Umgababa', feeCents: 2500, minutes: 15 } });
    const c = await tx.category.create({ data: { tenantId: id, name: 'Kotas' } });
    await tx.menuItem.create({ data: { id: `${slug}-meal`, tenantId: id, categoryId: c.id, name: 'Quarter Special', description: 'With 100% beef', priceCents: 4000 } });
    await tx.asset.create({ data: { id: `${slug}-photo`, tenantId: id, mime: 'image/webp', bytes: new Uint8Array([1]), width: 1, height: 1 } });
  });
  return id;
};
const on = (id: string) => owner.query(`UPDATE "Tenant" SET "state" = 'ACTIVE' WHERE "id" = $1`, [id]);
type K = Record<string, unknown> & { slug: string };
const kitchens = async () => (await db.$queryRaw<K[]>`SELECT * FROM market_kitchens()`).filter((k) => k.slug.startsWith('mk-'));
const meals = async (...words: string[]) => (await db.$queryRaw<{ slug: string }[]>`SELECT * FROM market_meals(${words}::text[], 50, 200)`).map((m) => m.slug).filter((s) => s.startsWith('mk-')).sort();
const photo = (id: string) => db.$queryRaw<unknown[]>`SELECT * FROM market_photo(${id})`;
const ids: Record<string, string> = {};

beforeAll(async () => { for (const s of ['mk-one', 'mk-two', 'mk-waiting']) ids[s] = await make(s); await on(ids['mk-one']!); await on(ids['mk-two']!); });

describe('the shared site', () => {
  it('shows only kitchens that LiboTech switched on', async () => {
    expect((await kitchens()).map((k) => k.slug).sort()).toEqual(['mk-one', 'mk-two']);
    expect(await meals()).toEqual(['mk-one', 'mk-two']);
    expect(await photo('mk-one-photo')).toHaveLength(1);
    expect(await photo('mk-waiting-photo')).toHaveLength(0);
  });
  it('gives away nothing private', async () => {
    expect(Object.keys((await kitchens())[0]!).sort()).toEqual(['address', 'collection', 'counter', 'delivery', 'door', 'hours', 'id', 'kind', 'logo', 'name', 'paused', 'payable', 'photo', 'prep', 'slug', 'sold', 'special', 'zones']);
    expect(await db.order.count()).toBe(0);
  });
  it('finds meals by every word, and treats signs as plain text', async () => {
    expect(await meals('quarter', 'kota')).toEqual(['mk-one', 'mk-two']);
    expect(await meals('quarter', 'mk-one')).toEqual(['mk-one']);
    expect(await meals('quarter', 'pizza')).toEqual([]);
    expect(await meals('100%')).toEqual(['mk-one', 'mk-two']);
    expect(await meals('q%r')).toEqual([]);
  });
  it('lets an owner take only their own kitchen off', async () => {
    await withTenant(ids['mk-two']!, (tx) => tx.tenant.updateMany({ data: { listed: false } }));
    expect((await kitchens()).map((k) => k.slug)).toEqual(['mk-one']);
    expect(await meals('quarter')).toEqual(['mk-one']);
  });
  it('sends the order to the right kitchen and marks where it came from', async () => {
    const id = ids['mk-one']!, zone = await withTenant(id, (tx) => tx.deliveryZone.findFirstOrThrow());
    const input = { lines: [{ itemId: 'mk-one-meal', optionIds: [], qty: 2 }], type: 'DELIVERY' as const, zoneId: zone.id, address: '1 Road', name: 'T', phone: '+27820000000', email: `${randomUUID()}@b.co`, whatsappOptIn: false, viaMarket: true };
    const o = await placeOrder(id, input);
    expect(o.totalCents).toBe(10500);
    expect((await withTenant(id, (tx) => tx.order.findUniqueOrThrow({ where: { id: o.orderId } }))).viaMarket).toBe(true);
    await expect(placeOrder(id, { ...input, lines: [{ itemId: 'mk-two-meal', optionIds: [], qty: 1 }] })).rejects.toThrow(/no longer on the menu/);
  });
});
