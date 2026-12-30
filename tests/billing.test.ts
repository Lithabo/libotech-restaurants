import pg from 'pg';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { plans } from '@/lib/plans';
import { isStopped, standing } from '@/lib/billing';
import { hmac512, sha256 } from '@/lib/crypto';
import { db, withTenant } from '@/lib/db';
import { processOutbox } from '@/lib/notify';
import { placeOrder } from '@/lib/orders';
import { bankLines, invoiceFile, invoicesOf, openInvoice, payerOf } from '@/lib/plan-invoice';
import { applyPlanPayment, remind, settle, startPlanPayment } from '@/lib/plan-pay';
import { POST } from '@/app/api/webhooks/plan/route';

const owner = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });
const admin = sha256('billing-admin'), DAY = 86_400_000;
let k = '';
const kitchen = () => db.tenant.findUniqueOrThrow({ where: { id: k } });
const dates = (trial: Date | null, paid: Date | null) => owner.query('UPDATE "Tenant" SET "trialEndsAt" = $2::timestamptz AT TIME ZONE \'UTC\', "paidUntil" = $3::timestamptz AT TIME ZONE \'UTC\' WHERE "id" = $1', [k, trial, paid]);
const ago = (days: number) => new Date(Date.now() - days * DAY);
const order = () => placeOrder(k, { lines: [{ itemId: 'pay-meal', optionIds: [], qty: 1 }], type: 'COLLECTION', name: 'T', phone: '+27820000000', email: 'a@b.co', whatsappOptIn: false });
const start = async () => (await startPlanPayment(await kitchen(), 'boss@example.com', 'https://pay.test')).split('/').pop()!;

beforeAll(async () => {
  await owner.query(`INSERT INTO "PlatformAdmin" VALUES ('pay-a', 'pay@libotech.test', 'LiboTech', 'h') ON CONFLICT DO NOTHING`);
  await owner.query(`INSERT INTO "PlatformSession" VALUES ($1, 'pay-a', now() + interval '1 day') ON CONFLICT DO NOTHING`, [admin]);
  k = (await db.$queryRaw<{ id: string }[]>`SELECT kitchen_apply('payer', 'payer.test', 'Payer', 'Takeaway', 'one', 'docket', 'Here', '0820000000', 'boss@example.com', 'Boss', 'hash') AS id`)[0]!.id;
  await db.$executeRaw`SELECT platform_set_kitchen(${admin}, ${k}, 'ACTIVE', NULL)`;
  await withTenant(k, async (tx) => {
    await tx.openingHours.updateMany({ data: { opens: 0, closes: 1440 } });
    await tx.category.create({ data: { id: 'pay-cat', tenantId: k, name: 'Meals' } });
    await tx.menuItem.create({ data: { id: 'pay-meal', tenantId: k, categoryId: 'pay-cat', name: 'Burger', priceCents: 8000 } });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('when a kitchen pauses', () => {
  const t = { slug: 'x', state: 'ACTIVE', trialEndsAt: new Date('2027-01-13T12:00:00Z'), paidUntil: null };
  const at = (s: string, more = {}) => standing({ ...t, ...more }, new Date(s)).stage;
  it('reminds, waits three full days, then stops at 04:00 South African time', () => {
    expect([at('2027-01-09T21:59:00Z'), at('2027-01-09T22:00:00Z'), at('2027-01-12T21:59:00Z'), at('2027-01-13T08:00:00Z'), at('2027-01-13T22:00:00Z'), at('2027-01-17T01:59:00Z'), at('2027-01-17T02:00:00Z')])
      .toEqual(['ok', 'soon', 'soon', 'today', 'late', 'late', 'stopped']);
  });
  it('uses the later date, and leaves out kitchens that are not on a plan', () => {
    const late = '2027-02-01T10:00:00Z';
    expect(at(late, { paidUntil: new Date('2027-02-20T10:00:00Z') })).toBe('ok');
    expect(at(late, { trialEndsAt: null })).toBe('none');
    expect(at(late, { slug: 'test-kitchen' })).toBe('none');
    expect(isStopped({ ...t, state: 'PENDING' }, new Date(late))).toBe(false);
  });
});

describe('paying', () => {
  it('stops orders when unpaid and starts them again the moment a card payment is confirmed, once', async () => {
    await dates(ago(3), null);
    await expect(order()).resolves.toBeTruthy();
    await dates(ago(10), null);
    await expect(order()).rejects.toThrow(/short break/);
    const ref = await start(), paid = { reference: ref, amount: 29900, currency: 'ZAR' };
    expect(await Promise.all([applyPlanPayment(paid), applyPlanPayment(paid)]).then((r) => r.sort())).toEqual(['already', 'paid']);
    const until = (await kitchen()).paidUntil!.getTime();
    expect(until).toBeGreaterThan(Date.now() + 27 * DAY); expect(until).toBeLessThan(Date.now() + 32 * DAY);
    await expect(order()).resolves.toBeTruthy();
  });
  it('counts on from the due date when paid early or in the extra days', async () => {
    const due = new Date('2099-01-13T10:00:00.000Z');
    await dates(due, null);
    await applyPlanPayment({ reference: await start(), amount: 29900, currency: 'ZAR' });
    expect((await kitchen()).paidUntil!.toISOString()).toBe('2099-02-13T10:00:00.000Z');
  });
  it('agrees with the database about the pause moment', async () => {
    for (const days of [2.5, 3, 3.5, 4, 4.5, 5]) {
      const due = ago(days); await dates(due, null);
      const stopped = isStopped(await kitchen());
      await applyPlanPayment({ reference: await start(), amount: 29900, currency: 'ZAR' });
      const from = stopped ? Date.now() : due.getTime(), until = (await kitchen()).paidUntil!, back = new Date(until); back.setUTCMonth(back.getUTCMonth() - 1);
      if (back.getUTCDate() === until.getUTCDate()) expect(Math.abs(back.getTime() - from)).toBeLessThan(3 * DAY + 60_000);
      expect(until.getTime() - from).toBeGreaterThan(27.9 * DAY); expect(until.getTime() - from).toBeLessThan(31.1 * DAY);
    }
  });
  it('refuses a wrong amount, an unknown payment, and a kitchen marking itself as paid', async () => {
    await dates(ago(10), null);
    expect(await applyPlanPayment({ reference: await start(), amount: 100, currency: 'ZAR' })).toBe('mismatch');
    expect(await applyPlanPayment({ reference: await start(), amount: 29900, currency: 'USD' })).toBe('mismatch');
    expect(await applyPlanPayment({ reference: 'plan-nope', amount: 29900, currency: 'ZAR' })).toBe('unknown');
    expect(isStopped(await kitchen())).toBe(true);
    await expect(withTenant(k, (tx) => tx.tenant.update({ where: { id: k }, data: { paidUntil: new Date('2099-01-01') } }))).rejects.toThrow(/permission denied/);
    await expect(withTenant(k, (tx) => tx.planPayment.updateMany({ data: { status: 'PAID' } }))).rejects.toThrow(/permission denied/);
    await expect(withTenant(k, (tx) => tx.$executeRaw`INSERT INTO "PlanPayment" ("id", "tenantId", "reference", "plan", "status") VALUES ('x', ${k}, 'x', 'one', 'PAID')`)).rejects.toThrow(/permission denied/);
    await expect(db.$executeRaw`SELECT plan_extend(${k})`).rejects.toThrow(/permission denied/);
  });
  it('lets only the team record a bank payment, and a double tap adds one month', async () => {
    await dates(ago(10), null);
    const key = randomUUID(), record = (session: string) => db.$executeRaw`SELECT platform_record_payment(${session}, ${k}, ${key}, 29900)`;
    await expect(record('someone-else')).rejects.toThrow(/not signed in/);
    await record(admin); const first = (await kitchen()).paidUntil; await record(admin);
    expect((await kitchen()).paidUntil).toEqual(first);
    expect(isStopped(await kitchen())).toBe(false);
  });
  it('believes only messages that Paystack signed', async () => {
    await dates(ago(10), null);
    const ref = await start(), raw = JSON.stringify({ event: 'charge.success', data: { reference: ref, amount: 29900, currency: 'ZAR' } });
    const send = (sig: string) => POST(new Request('https://x.test', { method: 'POST', body: raw, headers: { 'x-paystack-signature': sig } })).then((r) => r.status);
    expect(await send(hmac512('demo-secret', raw))).toBe(404);
    vi.stubEnv('PLATFORM_PAYSTACK_KEY', 'sk_test_platform');
    expect(await send(hmac512('demo-secret', raw))).toBe(401);
    expect(isStopped(await kitchen())).toBe(true);
    expect(await send(hmac512('sk_test_platform', raw))).toBe(200);
    expect(isStopped(await kitchen())).toBe(false);
  });
  it('finds a payment whose message never arrived', async () => {
    await dates(ago(10), null);
    const ref = await start();
    vi.stubEnv('PLATFORM_PAYSTACK_KEY', 'sk_test_platform');
    vi.stubGlobal('fetch', async (url: string) => (url.endsWith(ref) ? Response.json({ status: true, data: { id: 1, status: 'success', amount: 29900, currency: 'ZAR', reference: ref } }) : Response.json({ status: false, message: 'not found' }, { status: 404 })));
    await settle(k);
    expect(isStopped(await kitchen())).toBe(false);
  });
});

describe('reminders', () => {
  it('go out once each, in the daytime, from Takeaway Pro', async () => {
    await dates(new Date('2027-01-13T12:00:00Z'), null);
    const mails: { to: string; subject: string; text: string; attachments?: { filename: string; content: string }[] }[] = [];
    vi.stubEnv('SIGNUP_ALERT_KEY', 'x'); vi.stubEnv('SIGNUP_ALERT_TO', 'team@example.com'); vi.stubEnv('SIGNUP_ALERT_FROM', 'alerts@example.com');
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => { mails.push(JSON.parse(String(init.body))); return new Response('{}'); });
    const said: boolean[] = [];
    for (const at of ['2027-01-05T10:00:00Z', '2027-01-10T03:00:00Z', '2027-01-10T10:00:00Z', '2027-01-11T10:00:00Z', '2027-01-13T08:00:00Z', '2027-01-14T08:00:00Z', '2027-01-17T03:00:00Z', '2027-01-17T08:00:00Z', '2027-01-18T08:00:00Z']) said.push(await remind(k, new Date(at)));
    expect(said).toEqual([false, false, true, false, true, false, false, true, false]);
    await processOutbox(k);
    expect(mails.filter((m) => m.to === 'boss@example.com').map((m) => m.subject).sort()).toEqual(['Payer: Your free days end on 13 January 2027', 'Payer: Your free days end today', 'Payer: Your website is paused']);
    const { text } = mails.find((m) => m.to === 'boss@example.com')!;
    expect(text).toContain('https://kitchens.localhost/plan/payer');
    expect(text).not.toMatch(/libotech|lithabo/i);
    const [invoice] = await invoicesOf(k), sent = mails.filter((m) => m.to === 'boss@example.com');
    expect(sent.map((m) => m.attachments?.[0]?.filename)).toEqual(Array(3).fill(`Takeaway-Pro-${invoice!.number}.pdf`));
    expect(Buffer.from(sent[0]!.attachments![0]!.content, 'base64').subarray(0, 5).toString()).toBe('%PDF-');
    expect(sent[0]!.text).toContain(invoice!.number);
    expect(mails.filter((m) => m.to === 'team@example.com').map((m) => m.subject)).toEqual(['Payer is paused']);
  });
});

describe('invoices', () => {
  const due = new Date('2099-01-13T10:00:00.000Z');
  it('writes one for each month, keeps it, and a payment marks it as paid', async () => {
    await dates(due, null);
    const [a, b] = await Promise.all([openInvoice(await kitchen()), openInvoice(await kitchen())]);
    expect(a).toMatchObject({ amountCents: 29900, planName: plans[0]!.name, dueAt: due, billTo: { name: 'Payer', lines: ['Attn: Boss', 'Here', 'boss@example.com · 0820000000'] } });
    expect(a!.number).toMatch(/^TP-\d{4}-[0-9A-F]{8}$/); expect(b!.id).toBe(a!.id);
    await applyPlanPayment({ reference: await start(), amount: 29900, currency: 'ZAR' });
    expect((await invoicesOf(k)).find((i) => i.id === a!.id)).toMatchObject({ until: new Date('2099-02-13T10:00:00.000Z'), paidAt: expect.any(Date) });
    const next = await openInvoice(await kitchen());
    expect(next!.id).not.toBe(a!.id); expect(next!.dueAt.toISOString()).toBe('2099-02-13T10:00:00.000Z');
    // A new plan cancels the old invoice. The amount of an invoice that went out never changes.
    await db.$executeRaw`SELECT platform_set_kitchen(${admin}, ${k}, NULL, 'few')`;
    expect(await openInvoice(await kitchen())).toMatchObject({ amountCents: 59900, planName: plans[1]!.name });
    expect((await invoicesOf(k)).some((i) => i.id === next!.id)).toBe(false);
    await db.$executeRaw`SELECT platform_set_kitchen(${admin}, ${k}, NULL, 'one')`;
  });
  it('cannot be marked as paid, made cheaper or read by a kitchen', async () => {
    const i = (await openInvoice(await kitchen()))!;
    await expect(withTenant(k, (tx) => tx.$executeRaw`UPDATE "PlanInvoice" SET "paidAt" = now()`)).rejects.toThrow(/permission denied/);
    await expect(withTenant(k, (tx) => tx.$executeRaw`UPDATE "PlanInvoice" SET "amountCents" = 1`)).rejects.toThrow(/permission denied/);
    await owner.query(`INSERT INTO "Tenant" ("id","slug","name","heroTitle","heroText","address","phone","email") VALUES ('nosy','nosy','Nosy','','','','','x@x.co')`);
    expect(await invoiceFile('nosy', i.id, false)).toBeNull();
  });
  it('covers all the kitchens of one owner with one price, one date and one invoice', async () => {
    await dates(due, null);
    const two = (await db.$queryRaw<{ id: string }[]>`SELECT kitchen_apply('payer-two', 'payer-two.test', 'Payer Two', 'Takeaway', 'one', 'docket', 'There', '0820000000', 'boss@example.com', 'Boss', 'hash') AS id`)[0]!.id;
    await owner.query(`UPDATE "Tenant" SET "groupId" = 'payers' WHERE "id" = ANY($1)`, [[k, two]]);
    const second = () => db.tenant.findUniqueOrThrow({ where: { id: two } });
    expect((await payerOf(await second())).id).toBe(k);
    await db.$executeRaw`SELECT platform_set_kitchen(${admin}, ${two}, 'ACTIVE', NULL)`;
    await db.$executeRaw`SELECT platform_set_kitchen(${admin}, ${two}, NULL, 'few')`;
    expect([(await second()).trialEndsAt, (await kitchen()).plan]).toEqual([due, 'few']);
    const i = await openInvoice(await second());
    expect(i).toMatchObject({ tenantId: k, amountCents: 59900, covers: 'Payer, Payer Two' });
    expect(await remind(two, new Date('2099-01-12T10:00:00Z'))).toBe(false);
    const ref = (await startPlanPayment(await second(), 'boss@example.com', 'https://pay.test')).split('/').pop()!;
    expect(await applyPlanPayment({ reference: ref, amount: 59900, currency: 'ZAR' })).toBe('paid');
    expect([(await kitchen()).paidUntil, (await second()).paidUntil].map((d) => d!.toISOString())).toEqual(Array(2).fill('2099-02-13T10:00:00.000Z'));
    expect((await invoicesOf(k)).filter((x) => !x.paidAt)).toEqual([]);
  });
  it('reads the bank details from the settings', () => {
    vi.stubEnv('PLATFORM_BANK_DETAILS', 'Bank: Test Bank\\nAccount number: 123');
    expect(bankLines()).toEqual([['Bank', 'Test Bank'], ['Account number', '123']]);
  });
});
