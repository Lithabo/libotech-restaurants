import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { withTenant } from '@/lib/db';
import { mealCard } from '@/lib/meal-card';
import { advanceOrder, abandonOrder, confirmPayment, declineOrder, placeOrder } from '@/lib/orders';
import { freeMealValue, orderTotals } from '@/lib/pricing';

const owner = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });
const id = 'extras';
let me = '';
const rule = () => withTenant(id, (tx) => tx.tenant.findUniqueOrThrow({ where: { id } }));
const card = async () => { const t = await rule(); return withTenant(id, (tx) => mealCard(tx, t, me)); };
const place = (more = {}) => placeOrder(id, { lines: [{ itemId: 'x-meal', optionIds: [], qty: 2 }, { itemId: 'x-side', optionIds: [], qty: 1 }], type: 'COLLECTION', name: 'Test', phone: '+27820000000', email: 'x@example.com', whatsappOptIn: false, signedInCustomerId: me || undefined, ...more });
async function eat(more = {}) {
  const o = await place(more);
  await confirmPayment(id, { reference: o.reference, amount: o.totalCents, currency: 'ZAR', eventKey: `k-${o.reference}` });
  for (const s of ['RECEIVED', 'ACCEPTED', 'READY'] as const) await advanceOrder(id, o.orderId, s, 'Test');
  return o;
}

beforeAll(async () => {
  await owner.query(`INSERT INTO "Tenant" ("id","slug","name","heroTitle","heroText","address","phone","email") VALUES ($1,$1,$1,'','','','','x@x.co')`, [id]);
  await withTenant(id, async (tx) => {
    await tx.openingHours.createMany({ data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ tenantId: id, weekday, opens: 0, closes: 1440 })) });
    await tx.category.create({ data: { id: 'x-cat', tenantId: id, name: 'Meals' } });
    await tx.menuItem.createMany({ data: [{ id: 'x-meal', tenantId: id, categoryId: 'x-cat', name: 'Meal', priceCents: 9000 }, { id: 'x-side', tenantId: id, categoryId: 'x-cat', name: 'Side', priceCents: 2000 }] });
    me = (await tx.customer.create({ data: { tenantId: id, email: 'x@example.com' } })).id;
  });
});

describe('free meal after a number of orders', () => {
  it('takes one meal off, up to the limit, and never pays anyone', () => {
    expect(freeMealValue([9000, 2000], 10000)).toBe(9000);
    expect(freeMealValue([9000], 5000)).toBe(5000);
    expect(freeMealValue([], 5000)).toBe(0);
    const t = orderTotals({ subtotalCents: 9000, freeMealCents: 9000, voucher: { code: 'A', kind: 'AMOUNT', value: 5000, minSpendCents: 0 }, points: 100, pointValueCents: 5, deliveryCents: 1500, vatRateBp: 1500 });
    expect(t).toMatchObject({ freeMealCents: 9000, discountCents: 0, pointsRedeemed: 0, totalCents: 1500 });
  });
  it('is off until the owner switches it on, and counts from then', async () => {
    await eat();
    expect(await card()).toBeNull();
    await expect(place({ useFreeMeal: true })).rejects.toThrow(/not ready/);
    await withTenant(id, (tx) => tx.tenant.update({ where: { id }, data: { freeMealEvery: 3, freeMealMaxCents: 8000, freeMealFrom: new Date() } }));
    expect(await card()).toEqual({ need: 2, done: 0, ready: false });
  });
  it('gives the meal once, returns it when the order falls through, then starts again', async () => {
    await eat();
    await expect(place({ useFreeMeal: true })).rejects.toThrow(/not ready/);
    await eat();
    expect(await card()).toEqual({ need: 2, done: 2, ready: true });
    await expect(place({ useFreeMeal: true, signedInCustomerId: undefined })).rejects.toThrow(/Sign in/);
    const left = await place({ useFreeMeal: true });
    expect(left.totalCents).toBe(20000 - 8000);
    await expect(place({ useFreeMeal: true })).rejects.toThrow(/already on another order/);
    await abandonOrder(id, left.orderId);
    expect((await card())?.ready).toBe(true);
    const o = await place({ useFreeMeal: true });
    await confirmPayment(id, { reference: o.reference, amount: o.totalCents, currency: 'ZAR', eventKey: 'x-free' });
    await declineOrder(id, o.orderId, 'No gas', 'Test');
    expect((await card())?.ready).toBe(true);
    await eat({ useFreeMeal: true });
    expect(await card()).toEqual({ need: 2, done: 0, ready: false });
  });
  it('gives one meal when two checkouts race for it', async () => {
    await eat(); await eat();
    const r = await Promise.allSettled([place({ useFreeMeal: true }), place({ useFreeMeal: true })]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  });
});
