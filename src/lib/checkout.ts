import 'server-only';
import { z } from 'zod';
import { sendSoon } from './after-order';
import { visitorIp } from './auth';
import { hmac512 } from './crypto';
import { allow, uncount, withTenant } from './db';
import { clock, dayAndTime } from './format';
import { local, openUntil, slots } from './hours';
import { demoKeys, paystackKeys } from './keys';
import { mealCard } from './meal-card';
import { abandonOrder, checkVoucher, confirmPayment, placeOrder, pointsBalance } from './orders';
import { startPayment } from './paystack';
import { UserError, voucherDiscount } from './pricing';
import { canSignIn, demoMode, siteUrl, type Tenant } from './tenant';
import { receivePaystack } from './webhook';

/** Checkout for one kitchen, used by its own website and by the shared Takeaway Pro site. "base" is where its pages live. */
export type Place = { base: string; customerId?: string; viaMarket?: boolean };

export const email = z.string().trim().toLowerCase().pipe(z.email('Enter an email address like name@example.com.'));
export const phone = z.string().transform((s) => s.replace(/[\s()-]/g, '').replace(/^0(?=\d{9}$)/, '+27').replace(/^27(?=\d{9}$)/, '+27'))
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
  payOnSite: z.boolean().optional(),
  whatsappOptIn: z.boolean(),
  marketingOptIn: z.boolean().optional(),
});
export type CheckoutInput = z.input<typeof Order>;
export type CheckoutResult = { url: string } | { error: string; field?: string };

export async function startCheckout(t: Tenant, input: CheckoutInput, at: Place): Promise<CheckoutResult> {
  const parsed = Order.safeParse(input);
  if (!parsed.success) { const i = parsed.error.issues[0]!; return { error: i.message, field: String(i.path[0]) }; }
  if (!(await allow(`checkout:${t.id}:${await visitorIp()}`, 60, 600))) return { error: 'Too many tries. Wait a few minutes and try again.' };
  try {
    const keys = await paystackKeys(t.id);
    if (!parsed.data.payOnSite && !keys && !demoMode()) return { error: `Online payment is not set up yet. Call ${t.phone} to order.` };
    const o = await placeOrder(t.id, { ...parsed.data, signedInCustomerId: at.customerId, viaMarket: at.viaMarket });
    if (o.onSite) { sendSoon(t.id); return { url: `${at.base}/track/${o.token}` }; }
    const site = await siteUrl();
    if (o.totalCents === 0) {
      await confirmPayment(t.id, { reference: o.reference, amount: 0, currency: 'ZAR', eventKey: `free:${o.reference}` });
      sendSoon(t.id);
      return { url: `${at.base}/track/${o.token}` };
    }
    if (!keys) {
      await withTenant(t.id, (tx) => tx.payment.update({ where: { orderId: o.orderId }, data: { provider: 'demo' } }));
      return { url: `${at.base}/pay/demo/${o.reference}` };
    }
    try {
      const p = await startPayment(keys.secret, { email: o.email, amount: o.totalCents, reference: o.reference, callback_url: `${site}${at.base}/track/${o.token}`, metadata: { order: o.number, restaurant: t.slug } });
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

export async function voucherFor(t: Tenant, code: string, who: string, subtotalCents: number): Promise<{ code: string; discountCents: number } | { error: string }> {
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

/** Practice payment. It signs a message exactly as Paystack would and sends it down the same path. Returns the next page. */
export async function payDemo(t: Tenant, form: FormData, base: string): Promise<string> {
  if (!demoMode()) throw new Error('Practice payments are off');
  const reference = String(form.get('reference'));
  const p = await withTenant(t.id, (tx) => tx.payment.findUnique({ where: { reference }, include: { order: true } }));
  if (!p || p.provider !== 'demo') return '/';
  if (form.get('result') === 'fail') {
    await withTenant(t.id, (tx) => tx.payment.updateMany({ where: { id: p.id, status: 'PENDING' }, data: { status: 'FAILED' } }));
    return `${base}/pay/demo/${reference}?declined=1`;
  }
  const raw = JSON.stringify({ event: 'charge.success', data: { id: `demo-${p.id}`, reference, amount: p.amountCents, currency: 'ZAR' } });
  await receivePaystack(t.id, raw, new Headers({ 'x-paystack-signature': hmac512(demoKeys.secret, raw) }), demoKeys);
  return `${base}/track/${p.order.token}`;
}

/** Everything the checkout screen needs to know about a kitchen right now. */
export async function checkoutFacts(t: Tenant, customer: { id: string; name: string; email: string; phone: string } | null) {
  const now = new Date(), online = demoMode() || !!(await paystackKeys(t.id));
  const d = await withTenant(t.id, async (tx) => ({
    hours: await tx.openingHours.findMany(), special: await tx.specialHours.findMany(), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }),
    card: customer ? await mealCard(tx, t, customer.id) : null, keys: await tx.tenantSecret.findUnique({ where: { tenantId: t.id }, select: { whatsappPhoneId: true, whatsappTokenEnc: true } }),
    points: customer ? await pointsBalance(tx, customer.id) : 0,
    last: customer ? await tx.order.findFirst({ where: { customerId: customer.id, type: 'DELIVERY', paidAt: { not: null } }, orderBy: { paidAt: 'desc' } }) : null,
  }));
  const today = local(now).date;
  const times = (lead: number) => slots(now, d.hours, d.special, lead).map((s) => ({ iso: s.toISOString(), day: local(s).date === today ? 'Today' : dayAndTime(s).split(', ').slice(0, -1).join(', '), time: clock(s) }));
  return {
    shop: { online, payAtCounter: t.payAtCounter, payAtDoor: t.payAtDoor, paused: t.paused, delivery: t.deliveryEnabled, collection: t.collectionEnabled, address: t.address, prep: t.prepMinutes, pointValueCents: t.pointValueCents, freeMealMaxCents: t.freeMealMaxCents, rewards: canSignIn() && (t.pointValueCents > 0 || t.freeMealEvery > 1), whatsapp: demoMode() || !!(d.keys?.whatsappPhoneId && d.keys.whatsappTokenEnc), vatRateBp: t.vatRateBp, minOrderCents: t.minOrderCents, vat: !!t.vatNumber, openNow: !!openUntil(now, d.hours, d.special) },
    zones: d.zones.map((z) => ({ id: z.id, name: z.name, feeCents: z.feeCents, minutes: z.minutes, times: times(t.prepMinutes + z.minutes) })),
    collectTimes: times(t.prepMinutes),
    me: customer ? { name: customer.name, email: customer.email, phone: customer.phone, points: d.points, card: d.card, address: d.last?.address ?? '', zone: d.zones.find((z) => z.name === d.last?.zoneName)?.id ?? '' } : null,
  };
}
