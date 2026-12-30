import { withTenant, db, type Tx } from './db';
import { decrypt } from './crypto';
import { dayAndTime, orderNo, rand } from './format';
import { teamMail } from './team-mail';
import { PhoneGone, sendPush } from './push';
import type { Prisma } from '@/generated/prisma/client';
import type { OrderStatus } from '@/generated/prisma/enums';

export const GRAPH = 'https://graph.facebook.com/v27.0';

type OrderRow = {
  id: string; tenantId: string; status: OrderStatus; type: 'DELIVERY' | 'COLLECTION'; number: number; token: string;
  name: string; phone: string; email: string; totalCents: number; whatsappOptIn: boolean; scheduledFor: Date | null;
};

/** WhatsApp charges per message, so only the moments that matter are sent. */
export async function queueForStatus(tx: Tx, o: OrderRow) {
  const key = o.status === 'RECEIVED' ? 'order_confirmed' : o.status === 'DECLINED' ? 'order_declined'
    : o.status === 'ON_THE_ROAD' ? 'order_on_the_road' : o.status === 'READY' && o.type === 'COLLECTION' ? 'order_ready' : null;
  if (!key) return;
  const payload = { name: o.name, number: orderNo(o.number), total: rand(o.totalCents), token: o.token, when: o.scheduledFor ? dayAndTime(o.scheduledFor) : 'as soon as possible' };
  const base = { tenantId: o.tenantId, orderId: o.id, template: key, payload };
  // A phone that asked on the tracking page hears the moments that need someone to act.
  if (key !== 'order_confirmed') for (const phone of await tx.pushSub.findMany({ where: { orderId: o.id }, select: { id: true } })) await tx.notification.create({ data: { ...base, channel: 'push', recipient: phone.id } });
  if (o.whatsappOptIn) await tx.notification.create({ data: { ...base, channel: 'whatsapp', recipient: o.phone } });
  if (o.email && (key === 'order_confirmed' || key === 'order_declined')) await tx.notification.create({ data: { ...base, channel: 'email', recipient: o.email } });
}

type Payload = Record<string, string>;
const words: Record<string, (p: Payload, shop: string) => { subject: string; text: string }> = {
  order_confirmed: (p, s) => ({ subject: `Order ${p.number} is confirmed`, text: `Hi ${p.name}, ${s} has your order ${p.number} for ${p.total}, ${p.when}. Track it here: ${p.url}` }),
  order_on_the_road: (p, s) => ({ subject: `Order ${p.number} is on the way`, text: `Your ${s} order ${p.number} is on the road. Track it here: ${p.url}` }),
  order_ready: (p, s) => ({ subject: `Order ${p.number} is ready`, text: `Your ${s} order ${p.number} is ready to collect.` }),
  order_declined: (p, s) => ({ subject: `Order ${p.number} could not be made`, text: `Sorry ${p.name}, ${s} could not make order ${p.number}. Your ${p.total} is being refunded to the way you paid.` }),
  sign_in_code: (p, s) => ({ subject: `${p.code} is your ${s} code`, text: `Your ${s} sign-in code is ${p.code}. It works for 10 minutes. If you did not ask for it, ignore this email.` }),
  plan_notice: (p) => ({ subject: p.subject!, text: p.text! }),
  daily_summary: (p) => ({ subject: p.subject!, text: p.text! }),
};
export const wording = (template: string, payload: Payload, shop: string) => words[template]!(payload, shop);

async function sendWhatsApp(phoneId: string, tokenEnc: string, to: string, template: string, params: string[]) {
  const res = await fetch(`${GRAPH}/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${decrypt(tokenEnc)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp', to: to.replace(/\D/g, ''), type: 'template',
      template: { name: template, language: { code: 'en' }, components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text })) }] },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

async function sendEmail(m: { shop: string; replyTo: string; to: string; subject: string; text: string; attachments?: { filename: string; content: string }[] }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: `${m.shop.replace(/["<>]/g, '')} <${process.env.EMAIL_FROM}>`, reply_to: m.replyTo, to: m.to, subject: m.subject, text: m.text, attachments: m.attachments }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Email ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/** Sends what is waiting. A failure is retried later and never affects the order. */
export async function processOutbox(tenantId: string, receipt?: (orderToken: string) => Promise<Buffer | null>) {
  const batch = await withTenant(tenantId, async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Notification" WHERE "status" = 'QUEUED' AND "nextAt" <= now() ORDER BY "createdAt" LIMIT 20 FOR UPDATE SKIP LOCKED`;
    const ids = rows.map((r) => r.id);
    // Pushing nextAt forward claims the rows while they are being sent.
    await tx.notification.updateMany({ where: { id: { in: ids } }, data: { nextAt: new Date(Date.now() + 120_000), attempts: { increment: 1 } } });
    return tx.notification.findMany({ where: { id: { in: ids } } });
  });
  if (!batch.length) return 0;
  const tenant = await db.tenant.findUniqueOrThrow({ where: { id: tenantId } });
  const domain = await db.domain.findFirst({ where: { tenantId }, orderBy: { host: 'asc' } });
  const secret = await withTenant(tenantId, (tx) => tx.tenantSecret.findUnique({ where: { tenantId } }));
  for (const n of batch) {
    const p = n.payload as Payload;
    const payload: Payload = { ...p, url: p.token ? `https://${domain?.host}/track/${p.token}` : '' };
    const msg = wording(n.template, payload, tenant.name);
    let data: Prisma.NotificationUpdateInput;
    try {
      if (n.channel === 'push') {
        const phone = await withTenant(tenantId, (tx) => tx.pushSub.findUnique({ where: { id: n.recipient } }));
        if (!phone) data = { status: 'SKIPPED', error: 'This phone no longer wants messages' };
        else {
          await sendPush(phone, { title: msg.subject, body: p.short ?? msg.text.replace(/ Track it here:.*$/, ''), url: p.token ? `/track/${p.token}` : p.link ?? '/admin/sales?range=day', tag: p.token ?? n.template, icon: tenant.logoImageId ? `/media/${tenant.logoImageId}` : '/icon.svg' });
          data = { status: 'SENT' };
        }
      } else if (n.channel === 'whatsapp') {
        if (!secret?.whatsappPhoneId || !secret.whatsappTokenEnc) data = { status: 'SKIPPED', error: 'WhatsApp is not connected yet' };
        else {
          await sendWhatsApp(secret.whatsappPhoneId, secret.whatsappTokenEnc, n.recipient, n.template, [p.name!, p.number!, payload.url!]);
          data = { status: 'SENT' };
        }
      } else if (n.template === 'plan_notice') {
        // From Takeaway Pro itself, with its own key, so it works while emails to the kitchens' customers are still off.
        const file = p.invoice ? await (await import('./plan-pay')).planInvoice(tenantId, p.invoice) : null;
        data = (await teamMail({ to: n.recipient, ...msg, attachments: file ? [{ filename: file.filename, content: file.pdf.toString('base64') }] : undefined })) ? { status: 'SENT' } : { status: 'SKIPPED', error: 'Takeaway Pro email is not set up yet' };
      } else if (!process.env.RESEND_API_KEY) data = { status: 'SKIPPED', error: 'Email is not connected yet' };
      else {
        const pdf = n.template === 'order_confirmed' && receipt ? await receipt(p.token!) : null;
        await sendEmail({ shop: tenant.name, replyTo: tenant.email, to: n.recipient, ...msg, attachments: pdf ? [{ filename: `Receipt ${p.number}.pdf`, content: pdf.toString('base64') }] : undefined });
        data = { status: 'SENT' };
      }
    } catch (e) {
      if (e instanceof PhoneGone) await withTenant(tenantId, (tx) => tx.pushSub.deleteMany({ where: { id: n.recipient } }));
      const last = n.attempts >= 6 || e instanceof PhoneGone;
      data = { status: last ? 'FAILED' : 'QUEUED', error: String(e).slice(0, 300), nextAt: new Date(Date.now() + 2 ** n.attempts * 30_000) };
    }
    await withTenant(tenantId, (tx) => tx.notification.update({ where: { id: n.id }, data }));
  }
  return batch.length;
}

