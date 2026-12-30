import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { db, withTenant, allow } from '@/lib/db';
import { advanceOrder, confirmPayment, declineOrder, placeOrder, pointsBalance, releaseUnpaid, type PlaceOrder } from '@/lib/orders';
import { processOutbox } from '@/lib/notify';

const owner = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });

async function shop(id: string) {
  await owner.query(`INSERT INTO "Tenant" ("id","slug","name","heroTitle","heroText","address","phone","email") VALUES ($1,$1,$1,'','','','','x@x.co')`, [id]);
  await owner.query(`INSERT INTO "Domain" VALUES ($1 || '.test', $1)`, [id]);
  await withTenant(id, async (tx) => {
    await tx.openingHours.createMany({ data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ tenantId: id, weekday, opens: 0, closes: 1440 })) });
    await tx.deliveryZone.create({ data: { id: `${id}-zone`, tenantId: id, name: 'Town', feeCents: 2500 } });
    await tx.category.create({ data: { id: `${id}-cat`, tenantId: id, name: 'Meals' } });
    await tx.menuItem.create({ data: { id: `${id}-meal`, tenantId: id, categoryId: `${id}-cat`, name: 'Meal', priceCents: 10000 } });
    await tx.voucher.create({ data: { id: `${id}-v`, tenantId: id, code: 'ONCE', kind: 'AMOUNT', value: 5000, maxUses: 1 } });
  });
}
const order = (id: string, more: Partial<PlaceOrder> = {}): PlaceOrder => ({
  lines: [{ itemId: `${id}-meal`, optionIds: [], qty: 1 }], type: 'COLLECTION', name: 'Test', phone: '+27820000000', email: 'a@example.com', whatsappOptIn: true, ...more,
});
const pay = (id: string, o: { reference: string; totalCents: number }, more = {}) => confirmPayment(id, { reference: o.reference, amount: o.totalCents, currency: 'ZAR', eventKey: `k-${o.reference}`, ...more });
const status = (id: string, orderId: string) => withTenant(id, async (tx) => (await tx.order.findUnique({ where: { id: orderId } }))?.status);

beforeAll(async () => { await shop('one'); await shop('two'); });

describe('restaurants are kept apart by the database', () => {
  it('shows nothing when no restaurant is set', async () => {
    expect(await db.menuItem.count()).toBe(0);
    expect(await db.voucher.count()).toBe(0);
  });
  it('covers every table that belongs to a restaurant', async () => {
    const r = await owner.query(`SELECT c.table_name FROM information_schema.columns c JOIN pg_class p ON p.relname = c.table_name
      WHERE c.table_schema = 'public' AND c.column_name = 'tenantId' AND c.table_name <> 'Domain' AND NOT p.relrowsecurity`);
    expect(r.rows).toEqual([]);
  });
  it('cannot read, change, delete or plant rows in another restaurant', async () => {
    await withTenant('one', async (tx) => {
      expect(await tx.menuItem.findUnique({ where: { id: 'two-meal' } })).toBeNull();
      expect((await tx.menuItem.updateMany({ where: { id: 'two-meal' }, data: { priceCents: 1 } })).count).toBe(0);
      expect((await tx.menuItem.deleteMany({ where: { id: 'two-meal' } })).count).toBe(0);
      expect((await tx.tenant.updateMany({ where: { id: 'two' }, data: { paused: true } })).count).toBe(0);
    });
    await expect(withTenant('one', (tx) => tx.category.create({ data: { tenantId: 'two', name: 'Planted' } }))).rejects.toThrow(/row-level security/);
  });
  it('does not carry one restaurant into the next request', async () => {
    await withTenant('one', (tx) => tx.menuItem.count());
    expect(await Promise.all(Array.from({ length: 12 }, () => db.menuItem.count()))).toEqual(Array(12).fill(0));
  });
  it('refuses to order another restaurant\'s meal, or confirm its payment', async () => {
    await expect(placeOrder('one', order('two'))).rejects.toThrow(/no longer on the menu/);
    const o = await placeOrder('two', order('two'));
    expect(await pay('one', o)).toBe('unknown');
    expect(await status('two', o.orderId)).toBe('PENDING_PAYMENT');
  });
});

describe('payments', () => {
  it('reaches the kitchen once, however often Paystack repeats itself', async () => {
    const o = await placeOrder('one', order('one'));
    const results = await Promise.all([pay('one', o), pay('one', o), pay('one', o)]);
    expect(results.sort()).toEqual(['confirmed', 'repeat', 'repeat']);
    await withTenant('one', async (tx) => {
      expect(await tx.orderEvent.count({ where: { orderId: o.orderId } })).toBe(1);
      expect(await tx.notification.count({ where: { orderId: o.orderId } })).toBe(2);
    });
  });
  it('holds back a payment for the wrong amount or currency', async () => {
    const o = await placeOrder('one', order('one'));
    expect(await pay('one', o, { amount: 100 })).toBe('mismatch');
    expect(await pay('one', o, { currency: 'NGN' })).toBe('mismatch');
    expect(await status('one', o.orderId)).toBe('PENDING_PAYMENT');
  });
  it('still honours an order that was paid after the hold ran out', async () => {
    const o = await placeOrder('two', order('two', { voucherCode: 'ONCE' }));
    await releaseUnpaid('two', new Date(Date.now() + 31 * 60_000));
    expect(await status('two', o.orderId)).toBe('CANCELLED');
    expect(await withTenant('two', (tx) => tx.voucherUse.count())).toBe(0);
    expect(await pay('two', o)).toBe('confirmed');
    expect(await status('two', o.orderId)).toBe('RECEIVED');
    expect(await withTenant('two', (tx) => tx.voucherUse.count())).toBe(1);
  });
});

describe('vouchers and points', () => {
  it('lets only one of five simultaneous checkouts use the last voucher', async () => {
    const tries = await Promise.allSettled([1, 2, 3, 4, 5].map((n) => placeOrder('one', order('one', { email: `v${n}@example.com`, voucherCode: 'once' }))));
    expect(tries.filter((t) => t.status === 'fulfilled')).toHaveLength(1);
  });
  it('charges Paystack the price after the promo code, and accepts exactly that amount', async () => {
    await withTenant('one', (tx) => tx.voucher.create({ data: { tenantId: 'one', code: 'TENOFF', kind: 'PERCENT', value: 10 } }));
    const full = await placeOrder('one', order('one', { email: 'full@example.com' })), less = await placeOrder('one', order('one', { email: 'less@example.com', voucherCode: 'tenoff' }));
    const saved = await withTenant('one', (tx) => tx.order.findUniqueOrThrow({ where: { id: less.orderId }, include: { payment: true } }));
    expect(saved.discountCents).toBe(Math.floor(saved.subtotalCents / 10));
    expect(less.totalCents).toBe(full.totalCents - saved.discountCents);
    expect(saved.payment!.amountCents).toBe(less.totalCents);
    expect(await confirmPayment('one', { reference: less.reference, amount: less.totalCents, currency: 'ZAR', eventKey: 'promo-1' })).not.toBe('mismatch');
    expect((await withTenant('one', (tx) => tx.payment.findUniqueOrThrow({ where: { orderId: less.orderId } }))).status).toBe('PAID');
  });
  it('earns points on completion, spends them once, and needs a proven email', async () => {
    const first = await placeOrder('one', order('one', { email: 'points@example.com' }));
    await pay('one', first);
    await advanceOrder('one', first.orderId, 'RECEIVED', 'K');
    await advanceOrder('one', first.orderId, 'ACCEPTED', 'K');
    await advanceOrder('one', first.orderId, 'READY', 'K');
    const c = (await withTenant('one', (tx) => tx.customer.findFirst({ where: { email: 'points@example.com' } })))!;
    expect(await withTenant('one', (tx) => pointsBalance(tx, c.id))).toBe(100);
    await expect(placeOrder('one', order('one', { email: 'points@example.com', usePoints: true }))).rejects.toThrow(/Sign in/);
    const spend = () => placeOrder('one', order('one', { email: 'points@example.com', usePoints: true, signedInCustomerId: c.id }));
    const both = await Promise.all([spend(), spend()]);
    expect(both.map((o) => o.totalCents).sort()).toEqual([10000, 9500]);
    expect(await withTenant('one', (tx) => pointsBalance(tx, c.id))).toBe(0);
  });
  it('does not let a stranger change saved details by typing an email', async () => {
    await placeOrder('one', order('one', { email: 'points@example.com', name: 'Impostor', phone: '+27111111111' }));
    expect((await withTenant('one', (tx) => tx.customer.findFirst({ where: { email: 'points@example.com' } })))!.name).toBe('Test');
  });
});

describe('the kitchen', () => {
  it('does not skip a step when two people tap at once', async () => {
    const o = await placeOrder('one', order('one', { type: 'DELIVERY', zoneId: 'one-zone', address: '1 Road' }));
    expect(o.totalCents).toBe(12500);
    await pay('one', o);
    const taps = await Promise.all([advanceOrder('one', o.orderId, 'RECEIVED', 'A'), advanceOrder('one', o.orderId, 'RECEIVED', 'B')]);
    expect(taps.sort()).toEqual([false, true]);
    expect(await status('one', o.orderId)).toBe('ACCEPTED');
  });
  it('declines a paid order, marks the refund and cannot decline twice', async () => {
    const o = await placeOrder('one', order('one'));
    await pay('one', o);
    expect((await declineOrder('one', o.orderId, 'Out of buns', 'A')).status).toBe('REFUND_PENDING');
    await expect(declineOrder('one', o.orderId, 'Again', 'A')).rejects.toThrow(/no longer/);
  });
  it('refuses orders while paused, closed, below minimum or without an area', async () => {
    const set = (data: object) => withTenant('one', (tx) => tx.tenant.update({ where: { id: 'one' }, data }));
    await set({ paused: true });
    await expect(placeOrder('one', order('one'))).rejects.toThrow(/paused/);
    await set({ paused: false, minOrderCents: 20000 });
    await expect(placeOrder('one', order('one'))).rejects.toThrow(/smallest order/);
    await set({ minOrderCents: 0 });
    await expect(placeOrder('one', order('one', { type: 'DELIVERY' }))).rejects.toThrow(/area/);
    await withTenant('one', (tx) => tx.openingHours.updateMany({ data: { closed: true } }));
    await expect(placeOrder('one', order('one'))).rejects.toThrow(/closed/);
    await withTenant('one', (tx) => tx.openingHours.updateMany({ data: { closed: false } }));
  });
});

it('records messages without sending when no provider is connected', async () => {
  while (await processOutbox('one'));
  const left = await withTenant('one', (tx) => tx.notification.groupBy({ by: ['status'], _count: true }));
  expect(left.map((l) => l.status)).toEqual(['SKIPPED']);
});

it('limits repeated attempts', async () => {
  const r = [];
  for (let i = 0; i < 4; i++) r.push(await allow('t', 3, 60));
  expect(r).toEqual([true, true, true, false]);
});

describe('paying on site', () => {
  const site = (id: string, data: { payAtCounter?: boolean; payAtDoor?: boolean }) => withTenant(id, (tx) => tx.tenant.update({ where: { id }, data }));
  const row = (id: string, orderId: string) => withTenant(id, (tx) => tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { payment: true } }));
  const door = { type: 'DELIVERY' as const, zoneId: 'one-zone', address: '1 Road', payOnSite: true };

  it('is off until the kitchen allows it, separately for the counter and the door', async () => {
    await expect(placeOrder('one', order('one', { payOnSite: true }))).rejects.toThrow(/pay online/);
    await site('one', { payAtCounter: true });
    await placeOrder('one', order('one', { payOnSite: true }));
    await expect(placeOrder('one', order('one', door))).rejects.toThrow(/pay online/);
  });
  it('reaches the kitchen unpaid, is never released, and counts as a sale only once the money is taken', async () => {
    const o = await placeOrder('one', order('one', { payOnSite: true }));
    expect(await row('one', o.orderId)).toMatchObject({ status: 'RECEIVED', paidAt: null, payment: { provider: 'onsite', status: 'PENDING' } });
    await releaseUnpaid('one', new Date(Date.now() + 3 * 3600_000));
    expect(await status('one', o.orderId)).toBe('RECEIVED');
    await advanceOrder('one', o.orderId, 'RECEIVED', 'Sam');
    await advanceOrder('one', o.orderId, 'ACCEPTED', 'Sam');
    await expect(advanceOrder('one', o.orderId, 'READY', 'Sam')).rejects.toThrow(/Take the money first/);
    expect(await status('one', o.orderId)).toBe('READY');
    const both = await Promise.all([advanceOrder('one', o.orderId, 'READY', 'Sam', new Date(), 'cash'), advanceOrder('one', o.orderId, 'READY', 'Sam', new Date(), 'cash')]);
    expect(both.sort()).toEqual([false, true]);
    const done = await row('one', o.orderId);
    expect(done).toMatchObject({ status: 'COMPLETED', payment: { provider: 'cash', status: 'PAID' } });
    expect(done.paidAt).not.toBeNull();
  });
  it('declines without a refund, even when the driver finds nobody home', async () => {
    await site('one', { payAtDoor: true });
    const o = await placeOrder('one', order('one', door));
    for (const s of ['RECEIVED', 'ACCEPTED', 'READY'] as const) await advanceOrder('one', o.orderId, s, 'Sam');
    expect((await declineOrder('one', o.orderId, 'Nobody home', 'Sam')).status).toBe('FAILED');
    const paid = await placeOrder('one', order('one', { ...door, payOnSite: false }));
    await pay('one', paid);
    for (const s of ['RECEIVED', 'ACCEPTED', 'READY'] as const) await advanceOrder('one', paid.orderId, s, 'Sam');
    await expect(declineOrder('one', paid.orderId, 'x', 'Sam')).rejects.toThrow(/no longer be declined/);
  });
  it('puts counter money in the one open till, and door money in none', async () => {
    await withTenant('one', async (tx) => { const p = await tx.staffUser.create({ data: { tenantId: 'one', name: 'Till', role: 'CASHIER', email: 'till@one.test' } }); await tx.shift.create({ data: { id: 'one-shift', tenantId: 'one', staffId: p.id, floatCents: 0 } }); });
    const c = await placeOrder('one', order('one', { payOnSite: true })), d = await placeOrder('one', order('one', door));
    for (const s of ['RECEIVED', 'ACCEPTED'] as const) for (const x of [c, d]) await advanceOrder('one', x.orderId, s, 'Sam');
    await advanceOrder('one', c.orderId, 'READY', 'Sam', new Date(), 'cash');
    await advanceOrder('one', d.orderId, 'READY', 'Sam');
    await advanceOrder('one', d.orderId, 'ON_THE_ROAD', 'Sam', new Date(), 'card');
    expect((await row('one', c.orderId)).shiftId).toBe('one-shift');
    expect(await row('one', d.orderId)).toMatchObject({ shiftId: null, status: 'COMPLETED', payment: { provider: 'card', status: 'PAID' } });
  });
});
