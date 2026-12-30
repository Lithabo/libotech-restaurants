import { PayButton } from './pay';
import { payPlan } from '../../plan-actions';
import { requireStaff } from '@/lib/auth';
import { GRACE_DAYS, standing } from '@/lib/billing';
import { db, withTenant } from '@/lib/db';
import { longDate, rand } from '@/lib/format';
import { accountOf, bankLines, invoicesOf, invoiceState, openInvoice } from '@/lib/plan-invoice';
import { cardReady, settle } from '@/lib/plan-pay';
import { monthlyCents, planName, plans } from '@/lib/plans';

export const metadata = { title: 'Your plan' };

export default async function Plan({ searchParams }: { searchParams: Promise<{ reference?: string; paid?: string }> }) {
  const { tenant, staff } = await requireStaff('OWNER');
  const back = await searchParams;
  const account = await accountOf(tenant), payerId = account[0]!.id;
  // Back from Paystack, maybe before its message arrived: ask Paystack directly, then read the kitchen again.
  if (back.reference) await settle(payerId).catch((e) => console.error(e));
  const t = await db.tenant.findUniqueOrThrow({ where: { id: tenant.id } });
  const pay = standing(t), open = pay.stage === 'ok' || pay.stage === 'none' ? null : await openInvoice(t);
  // The papers name the owner of the first kitchen, so only that owner sees them from another kitchen.
  const mine = await withTenant(payerId, async (tx) => tenant.id === payerId || (!!staff.email && (await tx.staffUser.count({ where: { email: staff.email, role: 'OWNER', active: true } })) > 0));
  const done = await withTenant(payerId, (tx) => tx.planPayment.findMany({ where: { status: 'PAID' }, orderBy: { paidAt: 'desc' }, take: 12 })), past = mine ? done : [], invoices = mine ? await invoicesOf(payerId) : [];
  const price = open?.amountCents ?? monthlyCents(t.plan), plan = plans.find((p) => p.id === t.plan), bank = bankLines(), on = t.state === 'ACTIVE';
  const due = pay.due ? longDate(pay.due) : '', stop = pay.stop ? longDate(pay.stop) : '';
  const paid = done.some((p) => p.reference === back.reference) || (!!back.paid && on && pay.stage === 'ok');
  const [head, text] = t.state === 'PENDING' ? ['Your free days have not started', 'They start when the Takeaway Pro team switches your kitchen on. There is nothing to pay now.']
    : !on ? ['Your kitchen is switched off', 'The Takeaway Pro team switched it off. Please contact them before you pay.']
    : pay.stage === 'stopped' ? ['Pay to open your kitchen again', `Your payment was due on ${due}. Customers now see that you are taking a short break. Your menu, photos, customers and sales are all safe.`]
    : pay.stage === 'late' ? ['Your payment is late', `It was due on ${due}. Your website is still on, and pauses on ${stop} if we have no payment.`]
    : !due ? ['Your kitchen is on', 'There is no payment date on your kitchen.']
    : [pay.free ? `Free until ${due}` : `Paid until ${due}`, `Pay by then and nothing changes for your customers. You have ${GRACE_DAYS} extra days if a payment is late. After that your website pauses until you pay.`];
  return (
    <div className="mx-auto flex max-w-[980px] flex-col gap-7">
      <h1 className="title text-4xl">Your plan</h1>
      {paid && <p role="status" className="rounded-[20px] bg-[#cfe8d6] px-6 py-5 text-lg font-semibold text-[#0e4b3a]">Thank you, your payment arrived. Your website is on.</p>}
      {back.reference && !paid && <p role="status" className="card p-6 text-lg font-semibold">We have not received this payment yet. If you did pay, open this page again in a minute.</p>}
      <section aria-label="Your payment" className="card grid gap-8 p-6 sm:p-9 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col items-start gap-4"><h2 className="title text-3xl text-balance sm:text-4xl">{head}</h2><p className="max-w-[52ch] text-lg">{text}</p>
          {on && price && cardReady() && <PayButton act={payPlan}>Pay {rand(price)} by card</PayButton>}
          {on && price && cardReady() && <p className="text-muted">{pay.stage === 'stopped' ? 'Your website goes live again as soon as you have paid.' : 'This adds one month after the date above.'} You pay each month yourself. We never take money without you.</p>}</div>
        <div className="flex flex-col gap-1 rounded-[22px] bg-soft p-6"><h3 className="text-lg font-semibold">{planName(t.plan)}</h3><p className="title tab-nums text-5xl">{price ? rand(price) : 'Agreed price'}</p>{price && <p>a month for {account.length > 1 ? `your ${account.length} kitchens together` : 'your kitchen'}</p>}<p className="pt-3 text-muted">{plan?.size}. To change your plan, contact the Takeaway Pro team.</p></div>
      </section>
      {on && <section className="card flex flex-col gap-3 p-6 sm:p-8"><h2 className="text-2xl font-extrabold">Pay by bank transfer</h2>
        {bank.length ? <dl className="tab-nums grid max-w-md grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1 text-lg">{bank.map(([k, v]) => <div key={k + v} className="contents"><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl> : <p className="text-lg">Use the bank details on the invoice from the Takeaway Pro team.</p>}
        <p className="text-lg">Use <strong>{open?.number ?? t.slug}</strong> as the reference, so we know it is you. {pay.stage === 'stopped' ? 'We switch your website on again' : 'We add your month'} when the money shows in our account, which can take a day or two.</p></section>}
      {invoices.length > 0 && <section className="card p-6 sm:p-8"><h2 className="pb-3 text-2xl font-extrabold">Your invoices</h2><ul className="tab-nums">{invoices.map((i) => <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line py-3 text-lg"><span><strong>{rand(i.amountCents)}</strong>, due {longDate(i.dueAt)}<br /><span className="text-base text-muted">{i.number}, {invoiceState(i).label.toLowerCase()}</span></span><a href={`/admin/invoice/${i.id}`} target="_blank" rel="noreferrer" className="btn btn-line" aria-label={`Open invoice ${i.number}`}>Open invoice</a></li>)}</ul></section>}
      {past.length > 0 && <section className="card p-6 sm:p-8"><h2 className="pb-3 text-2xl font-extrabold">What you paid</h2><ul className="tab-nums">{past.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 border-t border-line py-3 text-lg"><span>{longDate(p.paidAt!)}, by {p.how === 'card' ? 'card' : 'bank transfer'}</span><strong>{p.amountCents ? rand(p.amountCents) : planName(p.plan)}</strong></li>)}</ul></section>}
    </div>
  );
}
