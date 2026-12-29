import { hmac512, sameText } from './crypto';

const API = 'https://api.paystack.co';

class PaystackError extends Error { constructor(message: string, readonly code: number) { super(message); } }

async function call<T>(secret: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: T };
  if (!res.ok || !json.status || !json.data) throw new PaystackError(`Paystack: ${json.message ?? res.status}`, res.status);
  return json.data;
}

export const keyMode = (secret: string): 'live' | 'test' => (secret.startsWith('sk_live_') ? 'live' : 'test');

/** Asks Paystack for the account balance, which only works with a good key. The balance itself is not kept or shown. */
export async function testKey(secret: string): Promise<'ok' | 'refused' | 'unsure'> {
  try { await call(secret, '/balance'); return 'ok'; } catch (e) { return e instanceof PaystackError && (e.code === 401 || e.code === 403) ? 'refused' : 'unsure'; }
}

export const startPayment = (secret: string, p: { email: string; amount: number; reference: string; callback_url: string; metadata: object }) =>
  call<{ authorization_url: string }>(secret, '/transaction/initialize', { ...p, currency: 'ZAR' });

export const lookUpPayment = (secret: string, reference: string) =>
  call<{ id: number; status: string; amount: number; currency: string; reference: string }>(secret, `/transaction/verify/${encodeURIComponent(reference)}`);

export const refundPayment = (secret: string, reference: string) => call<{ status: string }>(secret, '/refund', { transaction: reference });

/**
 * Accepts Paystack's new header (Paystack-Signature: t=…,v1=keyId:hex) and the
 * deprecated X-Paystack-Signature that it replaces.
 */
export function signatureOk(raw: string, headers: Headers, keys: { secret: string; webhook: string | null }, now = Date.now()): boolean {
  const modern = headers.get('paystack-signature');
  if (modern && keys.webhook) {
    const parts = modern.split(',').map((p) => p.trim());
    const t = parts.find((p) => p.startsWith('t='))?.slice(2) ?? '';
    if (!/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
    const expected = hmac512(keys.webhook, `${t}.${raw}`);
    return parts.filter((p) => p.startsWith('v1=')).some((p) => sameText(p.slice(3).split(':').pop() ?? '', expected));
  }
  const legacy = headers.get('x-paystack-signature');
  return !!legacy && sameText(legacy, hmac512(keys.secret, raw));
}
