import 'server-only';
import { standing } from './billing';
import { token } from './crypto';
import { db, withTenant } from './db';
import { longDate, rand } from './format';
import { local } from './hours';
import { lookUpPayment, startPayment } from './paystack';
import { accountOf, hostOf, invoiceFile, openInvoice, payerOf } from './plan-invoice';
import { monthlyCents, planName } from './plans';
import { UserError } from './pricing';
import { teamMail } from './team-mail';
import { demoMode, type Tenant } from './tenant';

/** Takeaway Pro's own Paystack account. The kitchens' accounts are for their food customers and are never used here. */
export const platformKeys = () => (process.env.PLATFORM_PAYSTACK_KEY ? { secret: process.env.PLATFORM_PAYSTACK_KEY, webhook: process.env.PLATFORM_PAYSTACK_WEBHOOK || null } : null);
export const cardReady = () => !!platformKeys() || demoMode();
export const planInvoice = (payerId: string, id: string) => invoiceFile(payerId, id, cardReady());

/** Starts a card payment for one month and says where to send the owner. */
export async function startPlanPayment(t: Tenant, email: string, site: string): Promise<string> {
  const payer = await payerOf(t), amount = (await openInvoice(t))?.amountCents ?? monthlyCents(payer.plan), keys = platformKeys();
  if (!amount || !cardReady()) throw new UserError('Paying by card is not ready for your plan. Please contact the Takeaway Pro team.');
  if (t.state !== 'ACTIVE') throw new UserError('Your kitchen is not switched on. Please contact the Takeaway Pro team first.');
  const reference = `plan-${token(15)}`;
  // Plain SQL, because the app has no right to set the columns that say a payment is done.
  await withTenant(payer.id, (tx) => tx.$executeRaw`INSERT INTO "PlanPayment" ("id", "tenantId", "reference", "plan", "amountCents") VALUES (${token(15)}, ${payer.id}, ${reference}, ${payer.plan}, ${amount})`);
  if (!keys) return `/pay/plan/${reference}`;
  try {
    return (await startPayment(keys.secret, { email, amount, reference, callback_url: `${site}/admin/plan`, metadata: { kitchen: t.slug, plan: t.plan } })).authorization_url;
  } catch (e) { console.error(e); throw new UserError('The payment page did not open. Nothing was charged. Please try again.'); }
}

/** Counts a confirmed payment once, however often we hear about it. The kitchen is back from this moment. */
export async function applyPlanPayment(p: { reference: string; amount: number; currency: string }) {
  const [r] = await db.$queryRaw<{ result: 'paid' | 'already' | 'unknown' | 'mismatch'; kitchen: string | null }[]>`SELECT * FROM plan_paid(${p.reference}, ${p.amount}::int, ${p.currency})`;
  if (r!.result === 'mismatch') console.warn(`Plan payment does not match: ${p.reference}`);
  if (r!.result === 'paid' || r!.result === 'mismatch') {
    const t = await db.tenant.findUniqueOrThrow({ where: { id: r!.kitchen! } });
    await teamMail(r!.result === 'paid'
      ? { subject: `${t.name} paid ${rand(p.amount)}`, text: `${t.name} paid ${rand(p.amount)} by card. The kitchen is paid until ${longDate(t.paidUntil!)}.` }
      : { subject: `Check a payment from ${t.name}`, text: `Paystack says ${t.name} paid ${p.currency} ${p.amount / 100}, which is not the price of their plan. Nothing was changed. Reference: ${p.reference}` }).catch((e) => console.error('The team was not told about a payment', e));
  }
  return r!.result;
}

/** Asks Paystack about payments we have not heard back on, so a lost message never leaves a paid kitchen paused. */
export async function settle(tenantId: string, now = new Date()) {
  const keys = platformKeys();
  if (!keys) return;
  const open = await withTenant(tenantId, (tx) => tx.planPayment.findMany({ where: { status: 'PENDING', createdAt: { gt: new Date(now.getTime() - 3 * 86_400_000) } }, orderBy: { createdAt: 'desc' }, take: 5 }));
  for (const o of open) {
    // Paystack answers with an error for a payment page that was never used.
    const p = await lookUpPayment(keys.secret, o.reference).catch(() => null);
    if (p?.status === 'success') await applyPlanPayment(p);
  }
}

const words = {
  soon: (due: string, stop: string, free: boolean) => ({ subject: free ? `Your free days end on ${due}` : `Your next payment is due on ${due}`, say: `${free ? 'Your free days on Takeaway Pro end' : 'Your next Takeaway Pro payment is due'} on ${due}. Pay by then and nothing changes for your customers. If we have no payment, your website pauses on ${stop}.` }),
  today: (_due: string, stop: string, free: boolean) => ({ subject: free ? 'Your free days end today' : 'Your payment is due today', say: `${free ? 'Your free days on Takeaway Pro end' : 'Your Takeaway Pro payment is due'} today. Your website stays on for 3 more days, in case your payment is late. After that it pauses on ${stop}.` }),
  stopped: () => ({ subject: 'Your website is paused', say: 'We have not received your Takeaway Pro payment, so your website is paused. Customers see that you are taking a short break. Nothing is deleted, and your website comes back when you pay.' }),
};

/** Run by the hourly job, in the daytime only. Each reminder is claimed in the step that writes it, so it goes out once. */
export async function remind(tenantId: string, now = new Date()): Promise<boolean> {
  const at = local(now).minutes;
  if (at < 480 || at >= 1200) return false;
  // All the kitchens of one owner pause together and are billed together, so only the first one sends the reminders.
  const me = await db.tenant.findUniqueOrThrow({ where: { id: tenantId } }), account = await accountOf(me), pay = standing(me, now), t = account.find((k) => k.state === 'ACTIVE');
  if (account[0]!.id !== tenantId || !t || !pay.due || !pay.stop) return false;
  // Someone who missed "today", because we were down, still hears it in the extra days.
  const kind = pay.stage === 'late' ? 'today' : pay.stage;
  if (kind !== 'soon' && kind !== 'today' && kind !== 'stopped') return false;
  const m = pay.stage === 'late'
    ? { subject: 'Your payment is late', say: `Your Takeaway Pro payment was due on ${longDate(pay.due)}. Your website pauses on ${longDate(pay.stop)} if we have no payment.` }
    : words[kind](longDate(pay.due), longDate(pay.stop), pay.free);
  const host = await hostOf(t.id), invoice = await openInvoice(me, now), price = invoice?.amountCents, all = account.map((k) => k.name).join(', ');
  const sent = await withTenant(tenantId, async (tx) => {
    const claimed = await tx.planNotice.createMany({ data: { id: `${tenantId}:${local(pay.due!).date}:${kind}`, tenantId }, skipDuplicates: true });
    if (!claimed.count) return false;
    const owners = await tx.staffUser.findMany({ where: { role: 'OWNER', active: true }, select: { id: true, name: true, email: true } });
    for (const o of owners) {
      const payload = { subject: `${t.name}: ${m.subject}`, short: m.say, link: '/admin/plan', text: [`Hi ${o.name},`, m.say, `${account.length > 1 ? 'Kitchens' : 'Kitchen'}: ${all}\nPlan: ${planName(t.plan)}${price ? `, ${rand(price)} a month${account.length > 1 ? ' for all of them' : ''}` : ''}`, ...(invoice ? [`Your LiboTech invoice ${invoice.number} is attached. If you pay by bank transfer, use this number as the reference.`] : []), `See your plan and pay: https://${host}/admin/plan`, 'Already paid? Reply to this email and we will check.', 'The Takeaway Pro team'].join('\n\n') };
      const base = { tenantId, template: 'plan_notice', payload: { ...payload, ...(invoice && { invoice: invoice.id }) } };
      if (o.email) await tx.notification.create({ data: { ...base, channel: 'email', recipient: o.email } });
      for (const p of await tx.pushSub.findMany({ where: { staff: { id: o.id } }, select: { id: true } })) await tx.notification.create({ data: { ...base, channel: 'push', recipient: p.id } });
    }
    return true;
  });
  if (sent && kind === 'soon' && !invoice) await teamMail({ subject: `${t.name} needs an invoice`, text: `${t.name} is due to pay on ${longDate(pay.due)}. Their plan has no fixed price, so no invoice was made. Please send one yourself.` }).catch((e) => console.error('The team was not told about an invoice', e));
  if (sent && kind === 'stopped') await teamMail({ subject: `${t.name} is paused`, text: `${t.name} was due to pay on ${longDate(pay.due)} and has not, so its website is paused. When the money arrives by bank transfer, open the kitchen on your control page and press "Payment arrived".` }).catch((e) => console.error('The team was not told about a pause', e));
  return sent;
}
