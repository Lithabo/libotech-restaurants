import pg from 'pg';
import { createHmac } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/webhooks/whatsapp/[slug]/route';
import { encrypt } from '@/lib/crypto';
import { withTenant } from '@/lib/db';
import { hasWhatsapp, plans, whatsappPlan } from '@/lib/plans';
import { chatLines, forgetChats, receiveWhatsapp, verifyToken } from '@/lib/whatsapp';

const owner = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });
const id = 'wachat', SECRET = 'a'.repeat(32);
let sent: { to?: string; recipient?: string; text: { body: string } }[] = [], n = 0;
const sign = (raw: string, secret = SECRET) => `sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`;
const body = (message: object, phone = '111222333') => JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: phone }, messages: [{ from: '27821234567', from_user_id: 'ZA.1', id: `m${++n}`, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', ...message }] } }] }] });
const post = (raw: string, sig = sign(raw)) => receiveWhatsapp(id, raw, sig);
const says = async (text: string, more: object = {}) => { sent = []; expect(await post(body({ text: { body: text }, ...more }))).toBe(200); return sent[0]?.text.body; };

beforeAll(async () => {
  for (const t of [id, 'wachat2']) {
    await owner.query(`INSERT INTO "Tenant" ("id","slug","name","heroTitle","heroText","address","phone","email","whatsappBot","plan") VALUES ($1,$1,'Zo','','','','031','x@x.co',true,$2)`, [t, whatsappPlan.id]);
    await owner.query(`INSERT INTO "Domain" VALUES ($1 || '.test', $1)`, [t]);
  }
  await withTenant(id, async (tx) => {
    await tx.tenantSecret.create({ data: { tenantId: id, whatsappPhoneId: '111222333', whatsappTokenEnc: encrypt('tok'), whatsappSecretEnc: encrypt(SECRET) } });
    await tx.category.create({ data: { tenantId: id, name: 'Food', items: { create: [{ tenantId: id, name: 'Kota', priceCents: 5000 }, { tenantId: id, name: 'Water', priceCents: 1200, sort: 1 }] } } });
  });
});
vi.stubGlobal('fetch', vi.fn(async (url: string, o: RequestInit) => { expect(url).toMatch(/^https:\/\/graph\.facebook\.com\/v\d+\.0\/111222333\/messages$/); sent.push(JSON.parse(String(o.body))); return new Response('{}'); }));
afterEach(() => { vi.useRealTimers(); });

describe('WhatsApp messages', () => {
  it('lets Meta check the address, and nobody else', async () => {
    const ask = (token: string) => GET(new Request(`https://x.test/?hub.mode=subscribe&hub.challenge=42&hub.verify_token=${token}`), { params: Promise.resolve({ slug: id }) });
    expect(await (await ask(verifyToken(id))).text()).toBe('42');
    expect((await ask(verifyToken('wachat2'))).status).toBe(403);
  });
  it('refuses anything WhatsApp did not sign', async () => {
    const raw = body({ text: { body: 'hi' } });
    expect(await post(raw, sign(raw, 'b'.repeat(32)))).toBe(401);
    expect(await receiveWhatsapp(id, raw, null)).toBe(401);
    expect(await receiveWhatsapp('wachat2', raw, sign(raw))).toBe(404);
    expect(sent).toEqual([]);
  });
  it('takes an order from hello to the payment link', async () => {
    expect(await says('hi')).toContain('1. Kota R50');
    expect(sent[0]).toMatchObject({ to: '27821234567', type: 'text' });
    expect(await says('2 kota and a water')).toContain('*Total R112*');
    const code = /https:\/\/wachat\.test\/w\/(\S+)/.exec((await says('done'))!)![1]!;
    expect((await chatLines(id, code))!.map((l) => l.qty)).toEqual([2, 1]);
    // Another kitchen cannot open it.
    expect(await chatLines('wachat2', code)).toBeNull();
    // Later the same day a new order starts empty.
    await owner.query(`UPDATE "WaChat" SET "sentAt" = "sentAt" - interval '31 minutes' WHERE "code" = $1`, [code]);
    expect(await says('water')).toContain('*Total R12*');
  });
  it('answers each message once, even when WhatsApp sends it again at the same time', async () => {
    const raw = body({ from: '27820000001', from_user_id: 'ZA.2', text: { body: 'kota' } });
    sent = [];
    await Promise.all([post(raw), post(raw), post(raw)]);
    expect(sent).toHaveLength(1);
    expect(await says('order', { from: '27820000001', from_user_id: 'ZA.2' })).toContain('1 x Kota');
  });
  it('answers people who hide their number', async () => {
    expect(await says('hi', { from: undefined, from_user_id: 'ZA.9' })).toContain('welcome to Zo');
    expect(sent[0]).toMatchObject({ recipient: 'ZA.9' });
    expect(sent[0]!.to).toBeUndefined();
  });
  it('tells only the sender how their order is doing', async () => {
    await withTenant(id, (tx) => tx.order.create({ data: { tenantId: id, number: 7, token: 'wa-7', type: 'COLLECTION', status: 'READY', name: 'A', phone: '+27821234567', email: '', subtotalCents: 1, totalCents: 1, vatCents: 0 } }));
    expect(await says('is my order ready?')).toBe('*Order 0007*\nIt is ready to collect.\nSee it here: https://wachat.test/track/wa-7');
    expect(await says('is my order ready?', { from: '27820000003', from_user_id: 'ZA.3' })).toContain('I cannot find an order');
  });
  it('ignores reactions, old messages and other numbers, and explains voice notes', async () => {
    sent = [];
    await post(body({ type: 'reaction', text: undefined })); await post(body({ timestamp: '1000', text: { body: 'hi' } })); await post(body({ text: { body: 'hi' } }, '999'));
    expect(sent).toEqual([]);
    expect(await says('', { type: 'audio', text: undefined })).toContain('not voice notes');
  });
  it('answers only on a plan that has WhatsApp ordering', async () => {
    const put = (plan: string) => owner.query(`UPDATE "Tenant" SET "plan" = $2 WHERE "id" = $1`, [id, plan]);
    for (const p of plans) { await put(p.id); expect(!!(await says('hi'))).toBe(hasWhatsapp(p.id)); }
    expect([hasWhatsapp('one'), hasWhatsapp(whatsappPlan.id), hasWhatsapp('nonsense')]).toEqual([false, true, false]);
    await put(whatsappPlan.id);
  });
  it('says nothing when it is switched off', async () => {
    await withTenant(id, (tx) => tx.tenant.update({ where: { id }, data: { whatsappBot: false } }));
    expect(await says('hi')).toBeUndefined();
  });
  it('keeps no phone numbers, and forgets chats after a day', async () => {
    const rows = (await owner.query(`SELECT * FROM "WaChat" WHERE "tenantId" = $1`, [id])).rows;
    expect(rows.length).toBeGreaterThan(2);
    expect(JSON.stringify(rows)).not.toMatch(/2782|ZA\.\d/);
    expect((await forgetChats(id)).count).toBe(0);
    expect((await forgetChats(id, new Date(Date.now() + 25 * 3_600_000))).count).toBe(rows.length);
  });
});
