import pg from 'pg';
import { createECDH, randomBytes } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import webpush from 'web-push';
import { withTenant } from '@/lib/db';
import { instant } from '@/lib/hours';
import { processOutbox } from '@/lib/notify';
import { advanceOrder, declineOrder } from '@/lib/orders';
import { forgetPhones, Phone, phoneKey } from '@/lib/push';
import { dayDue, dayInShort, queueSummary, sayDay } from '@/lib/summary';

const owner = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });
const id = 'alerts';
const keys = () => { const e = createECDH('prime256v1'); e.generateKeys(); return { p256dh: e.getPublicKey().toString('base64url'), auth: randomBytes(16).toString('base64url') }; };
const endpoint = (n: string) => `https://fcm.googleapis.com/fcm/send/${n}`;
let n = 0;
const order = (more: object = {}) => withTenant(id, (tx) => tx.order.create({ data: { tenantId: id, number: ++n, token: `al-${n}`, type: 'COLLECTION', status: 'RECEIVED', name: 'A', phone: '', email: '', subtotalCents: 10000, totalCents: 10000, vatCents: 0, paidAt: new Date(), payment: { create: { tenantId: id, reference: `al-${n}`, provider: 'demo', amountCents: 10000, status: 'PAID' } }, items: { create: { tenantId: id, menuItemId: 'm', name: 'Kota', qty: 2, unitCents: 5000, lineCents: 10000, optionIds: [], options: [] } }, ...more } }));
const watch = (orderId: string, name: string) => withTenant(id, (tx) => tx.pushSub.create({ data: { tenantId: id, orderId, endpoint: endpoint(name), ...keys() } }));
const send = vi.spyOn(webpush, 'sendNotification');

beforeAll(async () => {
  await owner.query(`INSERT INTO "Tenant" ("id","slug","name","heroTitle","heroText","address","phone","email") VALUES ($1,$1,'Mama Zo','','','','','x@x.co')`, [id]);
  await owner.query(`INSERT INTO "Domain" VALUES ('alerts.test', $1)`, [id]);
  await withTenant(id, (tx) => tx.openingHours.createMany({ data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ tenantId: id, weekday, opens: 540, closes: 1260, closed: weekday === 0 })) }));
});
beforeEach(() => { send.mockReset().mockResolvedValue({ statusCode: 201, body: '', headers: {} }); });

describe('phone alerts', () => {
  it('only accepts addresses of the phone makers', () => {
    const ok = (e: string) => Phone.safeParse({ endpoint: e, keys: keys() }).success;
    for (const e of [endpoint('x'), 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) expect(ok(e)).toBe(true);
    for (const e of ['http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/x', 'https://fcm.googleapis.com:8080/x', 'https://a@fcm.googleapis.com/x', 'https://169.254.169.254/', 'x']) expect(ok(e)).toBe(false);
  });
  it('makes one lasting key that the phone makers accept', () => {
    expect(phoneKey()).toBe(phoneKey());
    expect(Buffer.from(phoneKey(), 'base64url')).toHaveLength(65);
  });
  it('tells the phone when a collection is ready, once, and not at every step', async () => {
    const o = await order();
    await watch(o.id, 'ready');
    await advanceOrder(id, o.id, 'RECEIVED', 'K');
    await processOutbox(id);
    expect(send).not.toHaveBeenCalled();
    await advanceOrder(id, o.id, 'ACCEPTED', 'K');
    await processOutbox(id); await processOutbox(id);
    expect(send).toHaveBeenCalledTimes(1);
    const [to, body, options] = send.mock.calls[0]!;
    expect(to.endpoint).toBe(endpoint('ready'));
    expect(JSON.parse(String(body))).toMatchObject({ title: expect.stringMatching(/is ready$/), url: `/track/${o.token}`, body: expect.stringContaining('ready to collect') });
    // The library builds a real encrypted request from the same input.
    expect(webpush.generateRequestDetails(to, String(body), options).headers).toMatchObject({ 'Content-Encoding': 'aes128gcm', Authorization: expect.stringMatching(/^vapid t=/) });
  });
  it('tells the phone when the kitchen declines', async () => {
    const o = await order();
    await watch(o.id, 'no');
    await declineOrder(id, o.id, 'Closed early', 'K');
    await processOutbox(id);
    expect(JSON.parse(String(send.mock.calls[0]![1])).title).toMatch(/could not be made/);
  });
  it('forgets a phone that switched alerts off, and does not keep trying', async () => {
    const o = await order({ status: 'ACCEPTED' });
    await watch(o.id, 'gone');
    send.mockRejectedValue(Object.assign(new Error('gone'), { statusCode: 410 }));
    await advanceOrder(id, o.id, 'ACCEPTED', 'K');
    await processOutbox(id);
    await withTenant(id, async (tx) => {
      expect(await tx.pushSub.count({ where: { orderId: o.id } })).toBe(0);
      expect((await tx.notification.findFirst({ where: { orderId: o.id, channel: 'push' } }))!.status).toBe('FAILED');
    });
  });
  it('forgets phones an hour after the order is over, and keeps the rest', async () => {
    const done = await order({ status: 'COMPLETED' }), busy = await order();
    await watch(done.id, 'done'); await watch(busy.id, 'busy');
    await forgetPhones(id);
    expect(await withTenant(id, (tx) => tx.pushSub.count({ where: { orderId: done.id } }))).toBe(1);
    await forgetPhones(id, new Date(Date.now() + 2 * 3_600_000));
    expect(await withTenant(id, (tx) => tx.pushSub.count({ where: { orderId: { in: [done.id, busy.id] } } }))).toBe(1);
  });
});

describe('the daily summary', () => {
  // Friday 15 January 2027. Everything below is on a day no other test uses.
  const day = '2027-01-15', at = (d: string, m: number) => instant(d, m);
  it('knows which day is due', () => {
    expect(dayDue(1260, at(day, 1259))).toBe('2027-01-14');
    expect(dayDue(1260, at(day, 1260))).toBe(day);
    expect(dayDue(420, at(day, 421))).toBe('2027-01-14');
    expect(dayDue(420, at(day, 100))).toBe('2027-01-13');
  });
  it('adds up one South African day and compares it fairly', async () => {
    await order({ paidAt: at(day, 5) }); await order({ paidAt: at(day, 700), channel: 'TILL' }); await order({ paidAt: at(day, 800), status: 'DECLINED' });
    await order({ paidAt: at(day, -5) }); await order({ paidAt: at(day, 1445) });
    await order({ paidAt: at('2027-01-08', 700) }); await order({ paidAt: at('2027-01-08', 1300) });
    await withTenant(id, (tx) => tx.stockItem.create({ data: { tenantId: id, name: 'Russians', qty: 3, lowAt: 10 } }));
    const d = await withTenant(id, (tx) => dayInShort(tx, day, at(day, 1277)));
    expect(d).toMatchObject({ totalCents: 20000, orders: 2, lastWeekCents: 10000, tillCents: 10000, declined: 1, until: '21:17', meals: [{ name: 'Kota', n: 4 }], low: ['Russians'] });
    const said = sayDay(d, 'Mama Zo');
    expect(said.subject).toBe('Mama Zo: R200 on Friday');
    expect(said.text).toContain('from 2 orders, 100% more than last Friday');
    expect(said.short).toBe('2 orders, 100% more than last Friday. Best seller: Kota. 1 running low.');
  });
  it('is off until the owner switches it on', async () => { expect(await queueSummary(id, at(day, 1277))).toBe(false); });
  it('sends each day once to the owner\'s email and phones, however often the job runs', async () => {
    const boss = await withTenant(id, (tx) => tx.staffUser.create({ data: { tenantId: id, name: 'Zo', role: 'OWNER', phones: { create: { tenantId: id, endpoint: endpoint('boss'), ...keys() } } } }));
    const left = await withTenant(id, (tx) => tx.staffUser.create({ data: { tenantId: id, name: 'Left', role: 'MANAGER', active: false, phones: { create: { tenantId: id, endpoint: endpoint('left'), ...keys() } } } }));
    await withTenant(id, (tx) => tx.tenant.update({ where: { id }, data: { summaryAt: 1260, summaryEmail: 'zo@example.com', summarySent: '2027-01-14' } }));
    expect(await queueSummary(id, at(day, 1217))).toBe(false);
    const runs = await Promise.all([1, 2, 3].map(() => queueSummary(id, at(day, 1277))));
    expect(runs.filter(Boolean)).toHaveLength(1);
    expect(await queueSummary(id, at('2027-01-16', 17))).toBe(false);
    const rows = await withTenant(id, (tx) => tx.notification.findMany({ where: { template: 'daily_summary' }, orderBy: { channel: 'asc' } }));
    expect(rows.map((r) => r.channel)).toEqual(['email', 'push']);
    await processOutbox(id);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0].endpoint).toBe(endpoint('boss'));
    expect(JSON.parse(String(send.mock.calls[0]![1]))).toMatchObject({ title: 'Mama Zo: R200 on Friday', url: '/admin/sales?range=day' });
    expect(boss.id).not.toBe(left.id);
  });
  it('stays quiet on a closed day with no sales', async () => {
    expect(await queueSummary(id, at('2027-01-17', 1277))).toBe(false); // a Sunday
    expect(await queueSummary(id, at('2027-01-18', 1277))).toBe(true); // Monday, open but nothing sold
  });
});
