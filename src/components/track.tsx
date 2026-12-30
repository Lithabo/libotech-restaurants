import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClearCart } from '@/app/(store)/track/[token]/clear';
import { KeepOrder } from './keep-order';
import { Live } from './live';
import { sendSoon } from '@/lib/after-order';
import { withTenant } from '@/lib/db';
import { clock, dayAndTime, orderNo, rand } from '@/lib/format';
import { paystackKeys } from '@/lib/keys';
import { confirmPayment, owesOnSite } from '@/lib/orders';
import { lookUpPayment } from '@/lib/paystack';
import type { Tenant } from '@/lib/tenant';
import type { OrderStatus } from '@/generated/prisma/enums';

const load = (tenantId: string, token: string) => withTenant(tenantId, (tx) => tx.order.findUnique({ where: { token }, include: { items: true, events: { orderBy: { at: 'asc' } }, payment: true } }));

const headline: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Waiting for your payment', RECEIVED: 'The kitchen has your order', ACCEPTED: 'Your food is being made', READY: 'Your order is ready',
  ON_THE_ROAD: 'Your driver is on the way', COMPLETED: 'Done. Enjoy it hot', DECLINED: 'Sorry, the kitchen could not make this order', CANCELLED: 'This order was not paid, so it was not sent',
};

/** The tracking page of one order. "market" is set on the shared Takeaway Pro site. */
export async function TrackOrder({ t, token, reference, market }: { t: Tenant; token: string; reference?: string; market?: boolean }) {
  const base = market ? `/k/${t.slug}` : '';
  let o = await load(t.id, token);
  if (!o) notFound();
  // Back from Paystack before its message arrived: ask Paystack directly.
  if (['PENDING_PAYMENT', 'CANCELLED'].includes(o.status) && o.payment?.provider === 'paystack' && reference === o.payment.reference) {
    const keys = await paystackKeys(t.id);
    try {
      const p = keys && (await lookUpPayment(keys.secret, o.payment.reference));
      if (p?.status === 'success' && (await confirmPayment(t.id, { reference: p.reference, amount: p.amount, currency: p.currency, eventKey: `charge:${p.id}` })) === 'confirmed') sendSoon(t.id);
      o = (await load(t.id, token))!;
    } catch (e) { console.error(e); }
  }
  const owes = owesOnSite(o.payment);
  const steps: [OrderStatus, string][] = [['RECEIVED', 'Order received'], ['ACCEPTED', 'Accepted and cooking'], ['READY', o.type === 'DELIVERY' ? 'Packed and ready' : 'Ready to collect'], ...(o.type === 'DELIVERY' ? [['ON_THE_ROAD', 'Out for delivery'] as [OrderStatus, string]] : []), ['COMPLETED', o.type === 'DELIVERY' ? 'Delivered' : 'Collected']];
  const at = steps.findIndex(([s]) => s === o.status);
  const over = ['COMPLETED', 'DECLINED', 'CANCELLED'].includes(o.status);
  return (
    <div className="mx-auto max-w-lg px-4 pt-8 pb-16 lg:pt-12">
      {(o.paidAt || owes) && <ClearCart />}
      {(o.paidAt || owes) && market && <KeepOrder order={{ slug: t.slug, kitchen: t.name, token: o.token, number: o.number, at: o.createdAt.toISOString(), totalCents: o.totalCents }} />}
      {!over && <Live url={`/api/live?order=${o.token}${market ? `&kitchen=${t.slug}` : ''}`} offlineText="You are offline. This page updates when you are back." />}
      <article className="slip flex flex-col gap-4 px-6 py-6">
        <div className="flex items-start justify-between gap-4">
          <div><h1 className="title tab-nums text-4xl">No. {orderNo(o.number)}</h1>{market && <p className="pt-2 text-lg font-bold">{t.name}</p>}<p className="pt-2 text-lg">{o.type === 'DELIVERY' ? `Delivery to ${o.address}, ${o.zoneName}` : `Collect from ${t.address}`}</p></div>
          {owes && <p className="shrink-0 rounded-full bg-[#fdeba6] px-4 py-1.5 font-bold text-[#17110f]">Not paid yet</p>}
          {o.paidAt && <p className="shrink-0 rounded-full bg-[#cfe8d6] px-4 py-1.5 font-bold text-[#0e4b3a]">{o.status === 'DECLINED' ? (o.payment?.status === 'REFUNDED' ? 'Refunded' : 'Refund due') : 'Paid'}</p>}
        </div>
        <p role="status" className="text-2xl leading-tight font-extrabold [font-stretch:100%]"><span key={o.status} className="tick inline-block">{headline[o.status]}</span></p>
        {o.status === 'PENDING_PAYMENT' && <p className="text-lg">{o.payment?.status === 'MISMATCH' ? `Your payment needs a person to check it. Please call ${t.phone}.` : 'This page updates by itself once Paystack confirms. It usually takes a few seconds.'}</p>}
        {owes && !over && <p className="text-lg">Pay {rand(o.totalCents)} {o.type === 'DELIVERY' ? 'when the driver arrives' : 'when you collect'}, by cash or card.</p>}
        {o.status === 'DECLINED' && !o.paidAt && <p className="text-lg">You have not paid anything.</p>}
        {o.status === 'DECLINED' && o.paidAt && <p className="text-lg">Your {rand(o.totalCents)} goes back to the way you paid. Banks can take a few days to show it.</p>}
        {o.scheduledFor && !over && <p className="text-lg font-bold">Scheduled for {dayAndTime(o.scheduledFor)}</p>}
        {at >= 0 && (
          <ol className="text-lg">
            {steps.map(([s, label], i) => (
              <li key={s} aria-current={i === at ? 'step' : undefined} className={`grid min-h-12 grid-cols-[32px_minmax(0,1fr)_auto] items-center border-t border-line ${i === at ? 'font-extrabold' : ''} ${i > at ? 'text-muted' : ''}`}>
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden><path key={i < at ? 'done' : 'open'} className={i < at || o.status === 'COMPLETED' ? 'draw' : i === at ? 'breathe' : ''} pathLength="1" d={i < at || o.status === 'COMPLETED' ? 'M3 10l5 5L17 5' : i === at ? 'M4 10h12' : 'M10 10h.01'} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
                <span>{label}</span><span className="tab-nums">{i <= at ? (o.events.find((e) => e.status === s) ? clock(o.events.find((e) => e.status === s)!.at) : '') : ''}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="tab-nums flex flex-col gap-1.5 border-t border-line pt-4 text-lg">
          {o.items.map((i) => { const extra = [...(i.options as { name: string }[]).map((x) => x.name), i.note].filter(Boolean).join(', '); return <div key={i.id}><div className="flex justify-between gap-4"><span>{i.qty} {i.name}</span><span>{rand(i.lineCents)}</span></div>{extra && <p className="text-[15px] text-muted">{extra}</p>}</div>; })}
          {o.freeMealCents > 0 && <div className="flex justify-between"><span>Free meal</span><span>{rand(-o.freeMealCents)}</span></div>}
          {o.discountCents > 0 && <div className="flex justify-between"><span>Voucher {o.voucherCode}</span><span>{rand(-o.discountCents)}</span></div>}
          {o.loyaltyCents > 0 && <div className="flex justify-between"><span>{o.pointsRedeemed} points</span><span>{rand(-o.loyaltyCents)}</span></div>}
          {o.type === 'DELIVERY' && <div className="flex justify-between"><span>Delivery</span><span>{rand(o.deliveryCents)}</span></div>}
          <div className="flex justify-between pt-1 text-2xl font-bold"><span>Total</span><span>{rand(o.totalCents)}</span></div>
        </div>
      </article>
      <div className="flex flex-wrap gap-3 pt-6">
        {o.paidAt && <a className="btn btn-line flex-1" href={`${base}/receipt/${o.token}`}>Get PDF receipt</a>}
        <a className="btn btn-line flex-1" href={`tel:${t.phone.replace(/\s/g, '')}`}>Call the kitchen</a>
        {(over || o.status === 'PENDING_PAYMENT') && <Link className="btn btn-main w-full" href={`${base || '/'}#menu`}>Back to the menu</Link>}
      </div>
    </div>
  );
}
