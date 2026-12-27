import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { sha256 } from '@/lib/crypto';
import { db, withTenant } from '@/lib/db';
import { advanceOrder, confirmPayment, declineOrder, placeOrder } from '@/lib/orders';
import { closeShift, placeSale, type Sale } from '@/lib/till';

const owner = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });
const apply = async (slug: string, email = `${slug}@example.com`) => (await db.$queryRaw<{ id: string }[]>`SELECT kitchen_apply(${slug}, ${`${slug}.test`}, ${slug}, 'Takeaway', 'one', 'docket', 'Here', '0820000000', ${email}, 'Boss', 'hash') AS id`)[0]!.id;
const login = async (tenantId: string, role: 'OWNER' | 'KITCHEN' = 'OWNER') => {
  const id = sha256(randomUUID());
  await withTenant(tenantId, async (tx) => { const s = await tx.staffUser.findFirstOrThrow({ where: { role } }); await tx.staffSession.create({ data: { id, tenantId, staffId: s.id, expiresAt: new Date(Date.now() + 60_000) } }); });
  return id;
};
const admin = sha256('libotech');
const setState = (id: string, state: string, session = admin) => db.$executeRaw`SELECT platform_set_kitchen(${session}, ${id}, ${state}, NULL)`;
const group = (s: string) => db.$queryRaw<{ id: string; orders: bigint; low: bigint }[]>`SELECT * FROM group_kitchens(${s}, now() AT TIME ZONE 'UTC' - interval '1 day')`;
const stock = (id: string) => withTenant(id, async (tx) => (await tx.stockItem.findFirstOrThrow()).qty);

let k = '';
let shift = { id: '', staff: { name: 'Lindi' } };
const sale = (more: Partial<Sale> = {}): Sale => ({ key: randomUUID(), lines: [{ itemId: 'bun-meal', optionIds: [], qty: 1 }], name: '', table: '', method: 'cash', tenderedCents: 10000, ...more });

beforeAll(async () => {
  await owner.query(`INSERT INTO "PlatformAdmin" VALUES ('a', 'x@libotech.test', 'LiboTech', 'h') ON CONFLICT DO NOTHING`);
  await owner.query(`INSERT INTO "PlatformSession" VALUES ($1, 'a', now() + interval '1 day') ON CONFLICT DO NOTHING`, [admin]);
  k = await apply('bun');
  await withTenant(k, async (tx) => {
    await tx.openingHours.updateMany({ data: { opens: 0, closes: 1440 } });
    await tx.category.create({ data: { id: 'bun-cat', tenantId: k, name: 'Meals' } });
    await tx.menuItem.create({ data: { id: 'bun-meal', tenantId: k, categoryId: 'bun-cat', name: 'Burger', priceCents: 8000 } });
    const s = await tx.stockItem.create({ data: { tenantId: k, name: 'Buns', qty: 10, lowAt: 5 } });
    await tx.recipeLine.create({ data: { tenantId: k, menuItemId: 'bun-meal', stockItemId: s.id, qty: 2 } });
    const c = await tx.staffUser.create({ data: { tenantId: k, name: 'Lindi', role: 'CASHIER' } });
    shift = { id: (await tx.shift.create({ data: { tenantId: k, staffId: c.id, floatCents: 50000 } })).id, staff: { name: 'Lindi' } };
  });
});
const online = () => placeOrder(k, { lines: [{ itemId: 'bun-meal', optionIds: [], qty: 1 }], type: 'COLLECTION', name: 'T', phone: '+27820000000', email: 'a@b.co', whatsappOptIn: false });

describe('joining', () => {
  it('starts switched off, and only LiboTech can switch it on', async () => {
    await expect(online()).rejects.toThrow(/not taking online orders/);
    await expect(placeSale(k, shift, sale())).rejects.toThrow(/not switched on/);
    await expect(withTenant(k, (tx) => tx.tenant.update({ where: { id: k }, data: { state: 'ACTIVE' } }))).rejects.toThrow(/permission denied/);
    await expect(setState(k, 'ACTIVE', 'someone-else')).rejects.toThrow(/not signed in/);
    await setState(k, 'ACTIVE');
    const t = await db.tenant.findUniqueOrThrow({ where: { id: k } });
    expect(t.state).toBe('ACTIVE');
    expect(Math.round((t.trialEndsAt!.getTime() - Date.now()) / 86_400_000)).toBe(14);
  });
  it('does not restart the free trial when a kitchen is switched off and on', async () => {
    const before = (await db.tenant.findUniqueOrThrow({ where: { id: k } })).trialEndsAt;
    await setState(k, 'SUSPENDED');
    await expect(online()).rejects.toThrow(/not taking/);
    await setState(k, 'ACTIVE');
    expect((await db.tenant.findUniqueOrThrow({ where: { id: k } })).trialEndsAt).toEqual(before);
  });
  it('lets LiboTech staff change only their own password, from their own sign-in', async () => {
    await expect(db.$executeRaw`SELECT platform_set_password('nobody', 'x')`).rejects.toThrow(/not signed in/);
    await expect(db.platformAdmin.updateMany({ data: { passwordHash: 'x' } })).rejects.toThrow(/permission denied/);
    await db.$executeRaw`SELECT platform_set_password(${admin}, 'new-hash')`;
    expect((await db.platformAdmin.findUniqueOrThrow({ where: { id: 'a' } })).passwordHash).toBe('new-hash');
  });
  it('refuses a taken or crooked web address', async () => {
    await expect(apply('bun')).rejects.toThrow();
    await expect(db.$queryRaw`SELECT kitchen_apply('good', 'bun.test', 'x', '', 'one', 'docket', '', '', 'e@e.co', 'x', 'h')`).rejects.toThrow(/bad address/);
    await expect(db.$queryRaw`SELECT * FROM platform_kitchens('nobody')`).rejects.toThrow(/not signed in/);
  });
});

describe('the till', () => {
  it('sells once however often the button is tapped, gives change and uses stock', async () => {
    const s = sale();
    const r = await Promise.all([placeSale(k, shift, s), placeSale(k, shift, s), placeSale(k, shift, s)]);
    expect(new Set(r.map((x) => x!.number)).size).toBe(1);
    expect(r[0]!.changeCents).toBe(2000);
    expect(await stock(k)).toBe(8);
    await expect(placeSale(k, shift, sale({ tenderedCents: 7000 }))).rejects.toThrow(/less than the total/);
  });
  it('finishes a walk-in order without a customer account', async () => {
    const r = await placeSale(k, shift, sale({ method: 'card' }));
    const o = await withTenant(k, (tx) => tx.order.findFirstOrThrow({ where: { number: r!.number } }));
    for (const s of ['RECEIVED', 'ACCEPTED', 'READY'] as const) expect(await advanceOrder(k, o.id, s, 'K')).toBe(true);
    expect(await withTenant(k, (tx) => tx.notification.count({ where: { orderId: o.id, channel: 'email' } }))).toBe(0);
  });
  it('puts stock back when declined before cooking, but not after', async () => {
    const at = await stock(k);
    const a = await placeSale(k, shift, sale());
    const id = (n: number) => withTenant(k, async (tx) => (await tx.order.findFirstOrThrow({ where: { number: n } })).id);
    await declineOrder(k, await id(a!.number), 'No', 'M');
    expect(await stock(k)).toBe(at);
    const b = await placeSale(k, shift, sale());
    await advanceOrder(k, await id(b!.number), 'RECEIVED', 'K');
    await declineOrder(k, await id(b!.number), 'No', 'M');
    expect(await stock(k)).toBe(at - 2);
  });
  it('sells out by itself, online and at the till', async () => {
    const o = await online();
    await confirmPayment(k, { reference: o.reference, amount: o.totalCents, currency: 'ZAR', eventKey: 'e' });
    expect(await stock(k)).toBe(2);
    await expect(placeSale(k, shift, sale({ lines: [{ itemId: 'bun-meal', optionIds: [], qty: 2 }], tenderedCents: 20000 }))).rejects.toThrow(/not enough left/);
    await placeSale(k, shift, sale());
    await expect(online()).rejects.toThrow(/sold out/);
  });
  it('counts the drawer without card sales or refunds, then closes for good', async () => {
    const d = await closeShift(k, shift.id, 65000);
    // Float R500, two cash sales of R80 that were not refunded.
    expect(d).toMatchObject({ floatCents: 50000, cashCents: 16000, cardCents: 8000, expectedCents: 66000, differenceCents: -1000 });
    await expect(closeShift(k, shift.id, 0)).rejects.toThrow(/already/);
    await expect(placeSale(k, shift, sale())).rejects.toThrow();
  });
});

describe('owners with several kitchens', () => {
  it('sees and enters only their own', async () => {
    const mine = await login(k);
    expect(await group(mine)).toHaveLength(1);
    const [{ id }] = await db.$queryRaw<{ id: string }[]>`SELECT group_add(${mine}, 'bun-two', 'bun-two.test', 'Two', '') AS id` as [{ id: string }];
    expect((await db.tenant.findUniqueOrThrow({ where: { id } })).state).toBe('PENDING');
    expect((await group(mine)).map((x) => x.id).sort()).toEqual([k, id].sort());
    await db.$queryRaw`SELECT group_enter(${mine}, ${id}, 'pass')`;
    expect(await withTenant(id, (tx) => tx.handoff.count())).toBe(1);
    const other = await apply('stranger');
    await expect(db.$queryRaw`SELECT group_enter(${mine}, ${other}, 'p2')`).rejects.toThrow(/not their kitchen/);
    expect(await group(await login(other))).toHaveLength(1);
    await withTenant(k, (tx) => tx.staffUser.create({ data: { tenantId: k, name: 'Cook', email: 'cook@x.co', role: 'KITCHEN' } }));
    await expect(group(await login(k, 'KITCHEN'))).rejects.toThrow(/not an owner/);
  });
});
