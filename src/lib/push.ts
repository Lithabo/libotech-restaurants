import { createECDH, createHmac } from 'node:crypto';
import webpush from 'web-push';
import { z } from 'zod';
import { withTenant } from './db';

// Alerts that a phone shows by itself, sent through the phone maker's own free service. No account and no cost per message.

/** Only the phone makers' own services, so nobody can make this server call another address. */
const makers = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)$/;
export const Phone = z.object({
  endpoint: z.string().max(1000).refine((s) => { try { const u = new URL(s); return u.protocol === 'https:' && !u.port && !u.username && makers.test(u.hostname); } catch { return false; } }, 'This phone cannot get alerts from us.'),
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{80,100}={0,2}$/), auth: z.string().regex(/^[\w-]{20,30}={0,2}$/) }),
});
export type PhoneInput = z.input<typeof Phone>;

/** The key pair that proves messages come from us. It is worked out from SECRETS_KEY, so there is nothing extra to set up. Changing SECRETS_KEY means phones must ask again. */
function vapid() {
  const hex = process.env.SECRETS_KEY ?? '';
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('SECRETS_KEY must be 64 hex characters');
  const secret = createHmac('sha256', Buffer.from(hex, 'hex')).update('phone alerts v1').digest();
  const pair = createECDH('prime256v1');
  pair.setPrivateKey(secret);
  return { publicKey: pair.getPublicKey().toString('base64url'), privateKey: secret.toString('base64url') };
}
export const phoneKey = () => vapid().publicKey;

/** The person switched alerts off or cleared the site from their phone. */
export class PhoneGone extends Error {}

export async function sendPush(p: { endpoint: string; p256dh: string; auth: string }, m: { title: string; body: string; url: string; tag: string; icon: string }) {
  try {
    await webpush.sendNotification({ endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } }, JSON.stringify(m), {
      TTL: 3600, urgency: 'high', timeout: 15_000, vapidDetails: { subject: `https://${process.env.PLATFORM_HOST || 'kitchens.libotech.ai'}`, ...vapid() },
    });
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) throw new PhoneGone('This phone no longer wants messages');
    throw new Error(`Phone alert ${code ?? ''}: ${String((e as Error).message).slice(0, 200)}`);
  }
}

/** Forgets the phones of orders that are over. */
export const forgetPhones = (tenantId: string, now = new Date()) => withTenant(tenantId, (tx) => tx.pushSub.deleteMany({
  where: { order: { OR: [{ status: { in: ['COMPLETED', 'DECLINED', 'CANCELLED'] }, updatedAt: { lt: new Date(now.getTime() - 3_600_000) } }, { createdAt: { lt: new Date(now.getTime() - 7 * 86_400_000) } }] } },
}));
