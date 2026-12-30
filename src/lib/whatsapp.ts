import 'server-only';
import { createHmac } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import type { OrderStatus } from '@/generated/prisma/enums';
import { answer, newChat, type Chat, type ChatLine } from './chat';
import { decrypt, sameText, sha256, token } from './crypto';
import { allow, db, withTenant, type Tx } from './db';
import { orderNo } from './format';
import { loadMenu } from './menu';
import { GRAPH } from './notify';
import { hasWhatsapp } from './plans';
import { openState } from './shop';
import type { Tenant } from './tenant';
import { isStopped } from './billing';

const HOUR = 3_600_000;
/** What the owner pastes at Meta so that Meta can check the address is ours. It never changes and is different for every kitchen. */
export const verifyToken = (tenantId: string) => createHmac('sha256', process.env.SECRETS_KEY ?? '').update(`whatsapp:${tenantId}`).digest('hex').slice(0, 32);
export const fromWhatsapp = (raw: string, signature: string | null, secret: string) => sameText(signature ?? '', `sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`);

const now: Partial<Record<OrderStatus, string>> = {
  RECEIVED: 'The kitchen has it and will start soon.', ACCEPTED: 'It is being made now.', READY: 'It is ready.', ON_THE_ROAD: 'The driver is on the way to you.',
  COMPLETED: 'It is done. Enjoy your food.', DECLINED: 'Sorry, the kitchen could not make it. Your money is being sent back to the way you paid.',
};
async function lastOrder(tx: Tx, phone: string | null, site: string) {
  if (!phone) return null;
  const o = await tx.order.findFirst({ where: { phone: `+${phone}`, createdAt: { gt: new Date(Date.now() - 24 * HOUR) }, status: { in: Object.keys(now) as OrderStatus[] } }, orderBy: { createdAt: 'desc' } });
  if (!o) return null;
  return `*Order ${orderNo(o.number)}*\n${o.status === 'READY' && o.type === 'COLLECTION' ? 'It is ready to collect.' : o.status === 'READY' ? 'It is packed and waiting for the driver.' : now[o.status]}\nSee it here: ${site}/track/${o.token}`;
}

type From = { key: string; phone: string | null; site: string; message?: string };
/** Answers one message and remembers the order so far. Null means it was answered before. */
export async function talk(t: Tenant, from: From, text: string | null): Promise<string | null> {
  const id = sha256(`${t.id}:${from.key}`), menu = await loadMenu(t.id), at = new Date();
  return withTenant(t.id, async (tx) => {
    await tx.waChat.createMany({ data: { id, tenantId: t.id, code: token(9), data: newChat() }, skipDuplicates: true });
    // Two messages sent quickly are answered one after the other.
    await tx.$queryRaw`SELECT 1 FROM "WaChat" WHERE "id" = ${id} FOR UPDATE`;
    const row = await tx.waChat.findUniqueOrThrow({ where: { id } });
    if (from.message && row.seen.includes(from.message)) return null;
    const seen = from.message ? [...row.seen, from.message].slice(-20) : row.seen;
    // Half an hour after going to pay, or after a long silence, the next order starts empty.
    const fresh = at.getTime() - row.updatedAt.getTime() > 6 * HOUR || (row.sentAt && at.getTime() - row.sentAt.getTime() > HOUR / 2);
    const chat: Chat = fresh ? { ...newChat(), greeted: (row.data as Chat).greeted } : (row.data as Chat), code = fresh ? token(9) : row.code;
    const save = (data: Prisma.WaChatUpdateInput) => tx.waChat.update({ where: { id }, data: { seen, code, updatedAt: at, ...data } });
    if (text === null) { await save({ data: chat }); return 'Sorry, I can only read typed messages, not voice notes or pictures. Type *menu* to order.'; }
    const state = await openState(tx, t);
    const a = answer(text, chat, {
      name: t.name, menu, phone: t.phone, address: t.address, open: state.text, taking: t.state === 'ACTIVE' && !isStopped(t, at) && !t.paused, minCents: t.minOrderCents,
      delivery: t.deliveryEnabled, collection: t.collectionEnabled, link: `${from.site}/w/${code}`, site: from.site, order: await lastOrder(tx, from.phone, from.site),
    });
    await save({ data: a.chat, sentAt: a.done ? at : fresh ? null : row.sentAt });
    return a.say;
  });
}

/** The meals behind a payment link, or null when it is too old. */
export const chatLines = (tenantId: string, code: string): Promise<ChatLine[] | null> => withTenant(tenantId, async (tx) => ((await tx.waChat.findUnique({ where: { code } }))?.data as Chat | undefined)?.lines ?? null);
export const forgetChats = (tenantId: string, at = new Date()) => withTenant(tenantId, (tx) => tx.waChat.deleteMany({ where: { updatedAt: { lt: new Date(at.getTime() - 24 * HOUR) } } }));

type Message = { from?: string; from_user_id?: string; id?: string; timestamp?: string; type?: string; text?: { body?: string } };
type Body = { entry?: { changes?: { field?: string; value?: { metadata?: { phone_number_id?: string }; messages?: Message[] } }[] }[] };
const ignored = ['reaction', 'system', 'unsupported', 'sticker'];

/** One delivery from WhatsApp. Returns an HTTP status. Anything but 200 makes WhatsApp try again. */
export async function receiveWhatsapp(slug: string, raw: string, signature: string | null): Promise<number> {
  const t = await db.tenant.findUnique({ where: { slug } });
  const s = t && (await withTenant(t.id, (tx) => tx.tenantSecret.findUnique({ where: { tenantId: t.id } })));
  if (!t || !s?.whatsappSecretEnc || !s.whatsappPhoneId || !s.whatsappTokenEnc) return 404;
  if (!fromWhatsapp(raw, signature, decrypt(s.whatsappSecretEnc))) return 401;
  let body: Body;
  try { body = JSON.parse(raw); } catch { return 400; }
  if (!t.whatsappBot || !hasWhatsapp(t.plan)) return 200;
  const site = `https://${(await db.domain.findFirst({ where: { tenantId: t.id }, orderBy: { host: 'asc' } }))?.host}`;
  for (const { field, value } of body.entry?.flatMap((e) => e.changes ?? []) ?? []) {
    if (field !== 'messages' || value?.metadata?.phone_number_id !== s.whatsappPhoneId) continue;
    for (const m of value.messages ?? []) {
      // People with a WhatsApp username can hide their number, and then only the second one is there.
      const key = m.from_user_id ?? m.from;
      if (!key || !m.id || ignored.includes(m.type ?? '') || Date.now() / 1000 - Number(m.timestamp) > 3600) continue;
      // Every reply can cost the kitchen money, so one chat cannot run up a bill.
      if (!(await allow(`wa:${t.id}:${sha256(key)}`, 60, 3600))) continue;
      try {
        const say = await talk(t, { key, phone: m.from ?? null, site, message: m.id }, m.type === 'text' ? m.text?.body ?? '' : null);
        if (say) await sendText(s.whatsappPhoneId, s.whatsappTokenEnc, m.from ? { to: m.from } : { recipient: key }, say);
      } catch (e) { console.error('WhatsApp reply failed', e); }
    }
  }
  return 200;
}

async function sendText(phoneId: string, tokenEnc: string, who: { to: string } | { recipient: string }, body: string) {
  const res = await fetch(`${GRAPH}/${phoneId}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${decrypt(tokenEnc)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...who, type: 'text', text: { body: body.slice(0, 4096) } }), signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/** Asks WhatsApp which number these keys belong to. Sends nothing to anyone. */
export async function whichNumber(phoneId: string, accessToken: string): Promise<{ number: string; name: string } | 'refused' | 'offline'> {
  try {
    const res = await fetch(`${GRAPH}/${phoneId}?fields=display_phone_number,verified_name`, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10_000) });
    if (res.status >= 500) return 'offline';
    const d = (await res.json()) as { display_phone_number?: string; verified_name?: string };
    return res.ok && d.display_phone_number ? { number: d.display_phone_number, name: d.verified_name ?? '' } : 'refused';
  } catch { return 'offline'; }
}
