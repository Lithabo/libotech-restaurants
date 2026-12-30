'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { currentCustomer, signInCustomer, signOut, visitorIp } from '@/lib/auth';
import { sha256, sameText, sixDigits } from '@/lib/crypto';
import { allow, uncount, withTenant } from '@/lib/db';
import { demoKeys, paystackKeys } from '@/lib/keys';
import { hasCatering } from '@/lib/shop';
import { sendSoon } from '@/lib/after-order';
import { abandonOrder, checkVoucher, confirmPayment, placeOrder } from '@/lib/orders';
import { startPayment } from '@/lib/paystack';
import { UserError, voucherDiscount } from '@/lib/pricing';
import { Phone, type PhoneInput } from '@/lib/push';
import { canSignIn, demoMode, getTenant, siteUrl } from '@/lib/tenant';
import { local } from '@/lib/hours';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter an email address like name@example.com.'));
const phone = z.string().transform((s) => s.replace(/[\s()-]/g, '').replace(/^0(?=\d{9}$)/, '+27').replace(/^27(?=\d{9}$)/, '+27'))
  .pipe(z.string().regex(/^\+\d{9,15}$/, 'Enter a cell number like 082 123 4567.'));

const Order = z.object({
  lines: z.array(z.object({ itemId: z.string().max(40), optionIds: z.array(z.string().max(40)).max(40), qty: z.number().int(), note: z.string().max(140).default('') })).max(60),
  type: z.enum(['DELIVERY', 'COLLECTION']),
  name: z.string().trim().min(2, 'Enter your name.').max(80),
  phone, email,
  zoneId: z.string().max(40).optional(),
  address: z.string().max(200).optional(),
  scheduledFor: z.iso.datetime().optional(),
  notes: z.string().max(300).optional(),
  voucherCode: z.string().max(30).optional(),
  usePoints: z.boolean().optional(),
  useFreeMeal: z.boolean().optional(),
  whatsappOptIn: z.boolean(),
  marketingOptIn: z.boolean().optional(),
});
export type CheckoutInput = z.input<typeof Order>;
export type CheckoutResult = { url: string } | { error: string; field?: string };

export async function checkout(input: CheckoutInput): Promise<CheckoutResult> {
  const t = await getTenant();
  const parsed = Order.safeParse(input);
  if (!parsed.success) { const i = parsed.error.issues[0]!; return { error: i.message, field: String(i.path[0]) }; }
  if (!(await allow(`checkout:${t.id}:${await visitorIp()}`, 60, 600))) return { error: 'Too many tries. Wait a few minutes and try again.' };
  try {
    const keys = await paystackKeys(t.id);
    if (!keys && !demoMode()) return { error: `Online payment is not set up yet. Call ${t.phone} to order.` };
    const customer = await currentCustomer();
    const o = await placeOrder(t.id, { ...parsed.data, signedInCustomerId: customer?.id });
    const site = await siteUrl();
    if (o.totalCents === 0) {
      await confirmPayment(t.id, { reference: o.reference, amount: 0, currency: 'ZAR', eventKey: `free:${o.reference}` });
      sendSoon(t.id);
      return { url: `/track/${o.token}` };
    }
    if (!keys) {
      await withTenant(t.id, (tx) => tx.payment.update({ where: { orderId: o.orderId }, data: { provider: 'demo' } }));
      return { url: `/pay/demo/${o.reference}` };
    }
    try {
      const p = await startPayment(keys.secret, { email: o.email, amount: o.totalCents, reference: o.reference, callback_url: `${site}/track/${o.token}`, metadata: { order: o.number, restaurant: t.slug } });
      return { url: p.authorization_url };
    } catch (e) {
      console.error(e);
      await abandonOrder(t.id, o.orderId);
      return { error: 'The payment page did not open. Nothing was charged. Please try again.' };
    }
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    console.error(e);
    return { error: 'Your order did not go through and nothing was charged. Please try again.' };
  }
}

export async function tryVoucher(code: string, who: string, subtotalCents: number): Promise<{ code: string; discountCents: number } | { error: string }> {
  const t = await getTenant();
  const limit = `voucher:${t.id}:${await visitorIp()}`;
  if (!(await allow(limit, 30, 600))) return { error: 'Too many tries. Wait a few minutes and try again.' };
  try {
    const v = await withTenant(t.id, (tx) => checkVoucher(tx, String(code), String(who).trim().toLowerCase(), Number(subtotalCents) || 0, new Date()));
    await uncount(limit);
    return { code: v.code, discountCents: voucherDiscount(v, Number(subtotalCents) || 0) };
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    throw e;
  }
}

/** Remembers a phone for one order. Only someone with the order's private link can ask, and it is forgotten when the order is over. */
export async function watchOrder(token: string, input: PhoneInput): Promise<{ ok: boolean }> {
  const t = await getTenant();
  const p = Phone.safeParse(input);
  if (!p.success || !(await allow(`watch:${t.id}:${await visitorIp()}`, 20, 600))) return { ok: false };
  const { endpoint, keys } = p.data;
  return withTenant(t.id, async (tx) => {
    const o = await tx.order.findUnique({ where: { token: String(token) }, select: { id: true, status: true, _count: { select: { phones: true } } } });
    if (!o || !['RECEIVED', 'ACCEPTED', 'READY'].includes(o.status) || o._count.phones >= 5) return { ok: false };
    await tx.pushSub.upsert({ where: { orderId_endpoint: { orderId: o.id, endpoint } }, create: { tenantId: t.id, orderId: o.id, endpoint, ...keys }, update: keys });
    return { ok: true };
  });
}

const Catering = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(80), phone,
  date: z.iso.date('Choose the date of your function.'),
  guests: z.coerce.number('Enter how many people.').int().min(1, 'Enter how many people.').max(5000, 'For more than 5 000 people, please call us.'),
  place: z.string().trim().min(2, 'Tell us where the function is.').max(120), message: z.string().trim().max(600),
});
export type CateringState = { error?: string; sent?: { name: string; phone: string; date: string; guests: number; place: string; message: string } };
export async function askCatering(_: CateringState, form: FormData): Promise<CateringState> {
  const t = await getTenant();
  if (!hasCatering(t)) return { error: `Please call ${t.phone} about catering.` };
  const p = Catering.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0]!.message };
  if (p.data.date < local(new Date()).date) return { error: 'That date has passed. Choose another one.' };
  if (!(await allow(`catering:${t.id}:${await visitorIp()}`, 6, 3600))) return { error: `You have sent a few requests already. Please call ${t.phone}.` };
  await withTenant(t.id, (tx) => tx.cateringRequest.create({ data: { tenantId: t.id, ...p.data } }));
  return { sent: p.data };
}

export type CodeState = { step: 'email' | 'code'; email: string; error?: string; demoCode?: string };

export async function askForCode(_: CodeState, form: FormData): Promise<CodeState> {
  const t = await getTenant();
  if (!canSignIn()) return { step: 'email', email: '', error: `Signing in is not ready yet. Call ${t.phone} if you need help with an order.` };
  const e = email.safeParse(String(form.get('email') ?? ''));
  if (!e.success) return { step: 'email', email: String(form.get('email') ?? ''), error: e.error.issues[0]!.message };
  if (!(await allow(`code:${t.id}:${e.data}`, 5, 900)) || !(await allow(`code-ip:${t.id}:${await visitorIp()}`, 20, 900))) return { step: 'email', email: e.data, error: 'Too many codes asked for. Wait 15 minutes and try again.' };
  const code = sixDigits();
  await withTenant(t.id, async (tx) => {
    await tx.loginCode.deleteMany({ where: { email: e.data } });
    await tx.loginCode.create({ data: { tenantId: t.id, email: e.data, codeHash: sha256(`${t.id}:${e.data}:${code}`), expiresAt: new Date(Date.now() + 600_000) } });
    await tx.notification.create({ data: { tenantId: t.id, channel: 'email', recipient: e.data, template: 'sign_in_code', payload: { code } } });
  });
  sendSoon(t.id);
  return { step: 'code', email: e.data, demoCode: demoMode() ? code : undefined };
}

export async function useCode(prev: CodeState, form: FormData): Promise<CodeState> {
  const t = await getTenant();
  const code = String(form.get('code') ?? '').replace(/\D/g, '');
  const customer = await withTenant(t.id, async (tx) => {
    // Counting the try first means parallel guesses cannot slip past the limit.
    const hit = await tx.loginCode.updateMany({ where: { email: prev.email, expiresAt: { gt: new Date() }, attempts: { lt: 5 } }, data: { attempts: { increment: 1 } } });
    const row = hit.count ? await tx.loginCode.findFirst({ where: { email: prev.email } }) : null;
    if (!row || !sameText(row.codeHash, sha256(`${t.id}:${prev.email}:${code}`))) return null;
    await tx.loginCode.delete({ where: { id: row.id } });
    return tx.customer.upsert({ where: { tenantId_email: { tenantId: t.id, email: prev.email } }, create: { tenantId: t.id, email: prev.email }, update: {} });
  });
  if (!customer) return { ...prev, error: 'That code is wrong or has expired. Check it, or ask for a new one.' };
  await signInCustomer(t.id, customer.id);
  redirect('/account');
}

export async function leave() {
  await signOut('customer');
  redirect('/');
}

export async function saveDetails(_: { ok?: string; error?: string }, form: FormData) {
  const [t, c] = [await getTenant(), await currentCustomer()];
  if (!c) redirect('/account');
  const p = z.object({ name: z.string().trim().min(2, 'Enter your name.').max(80), phone }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0]!.message };
  await withTenant(t.id, (tx) => tx.customer.update({ where: { id: c.id }, data: { ...p.data, marketingOptIn: form.get('marketing') === 'on' } }));
  return { ok: 'Details saved' };
}

/** Practice payment. It signs a message exactly as Paystack would and sends it down the same path. */
export async function demoPay(form: FormData) {
  if (!demoMode()) throw new Error('Practice payments are off');
  const t = await getTenant();
  const reference = String(form.get('reference'));
  const p = await withTenant(t.id, (tx) => tx.payment.findUnique({ where: { reference }, include: { order: true } }));
  if (!p || p.provider !== 'demo') redirect('/');
  if (form.get('result') === 'fail') {
    await withTenant(t.id, (tx) => tx.payment.updateMany({ where: { id: p.id, status: 'PENDING' }, data: { status: 'FAILED' } }));
    redirect(`/pay/demo/${reference}?declined=1`);
  }
  const { hmac512 } = await import('@/lib/crypto');
  const { receivePaystack } = await import('@/lib/webhook');
  const raw = JSON.stringify({ event: 'charge.success', data: { id: `demo-${p.id}`, reference, amount: p.amountCents, currency: 'ZAR' } });
  await receivePaystack(t.id, raw, new Headers({ 'x-paystack-signature': hmac512(demoKeys.secret, raw) }), demoKeys);
  redirect(`/track/${p.order.token}`);
}
