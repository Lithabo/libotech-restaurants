import Link from 'next/link';
import { redirect } from 'next/navigation';
import { OrderBoard } from './orders/load';
import { Pulse } from './pulse';
import { Live } from '@/components/live';
import { Count } from '@/components/motion';
import { requireStaff } from '@/lib/auth';
import { isStopped } from '@/lib/billing';
import { withTenant } from '@/lib/db';
import { orderNo, rand } from '@/lib/format';
import { local } from '@/lib/hours';
import { sales } from '@/lib/sales';
import { missing } from '@/lib/stock';
import { amount } from '@/lib/stock-format';
import { dayCurve, liveOrders, photos } from '@/lib/today';

export const metadata = { title: 'Today' };
const whole = (c: number) => rand(Math.round(c / 100) * 100);
const stages = ['RECEIVED', 'ACCEPTED', 'READY', 'ON_THE_ROAD'];
const said: Record<string, string> = { RECEIVED: 'New', ACCEPTED: 'Cooking', READY: 'Ready', ON_THE_ROAD: 'On the road' };
const Photo = ({ id, className }: { id?: string | null; className: string }) => (id ? <img src={`/media/${id}?w=480`} alt="" className={`bg-photo object-cover ${className}`} /> : <span aria-hidden className={`block bg-photo ${className}`} />);

export default async function Today() {
  const me = await requireStaff();
  const { tenant, staff } = me;
  if (staff.role !== 'OWNER' && staff.role !== 'MANAGER') return <OrderBoard {...me} />;
  if (staff.role === 'OWNER' && isStopped(tenant)) redirect('/admin/plan');
  const now = new Date(), clock = local(now);
  const d = await withTenant(tenant.id, async (tx) => ({
    curve: await dayCurve(tx, now), day: await sales(tx, 'day', now), week: await sales(tx, 'week', now), live: await liveOrders(tx), pics: await photos(tx), out: await missing(tx),
    low: (await tx.stockItem.findMany({ where: { archived: false } })).filter((s) => s.qty <= s.lowAt), meals: await tx.menuItem.count({ where: { archived: false } }),
    asks: await tx.cateringRequest.count({ where: { done: false } }),
    refunds: await tx.order.count({ where: { status: 'DECLINED', payment: { status: 'REFUND_PENDING' } } }),
  }));
  const weekday = new Intl.DateTimeFormat('en-ZA', { weekday: 'long', timeZone: 'Africa/Johannesburg' }).format(now);
  const date = new Intl.DateTimeFormat('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Johannesburg' }).format(now);
  const gap = d.curve.today - d.curve.sameTime;
  const best = d.day.meals.length ? d.day.meals : d.week.meals, span = d.day.meals.length ? 'today' : 'this week', star = best[0];
  const jobs: [string, string, string, string][] = [
    ...(d.refunds ? [[`${d.refunds} ${d.refunds === 1 ? 'refund' : 'refunds'} to finish`, 'Declined, but the money is not back yet', '/admin/orders', 'Finish'] as [string, string, string, string]] : []),
    ...(d.asks ? [[`${d.asks} catering ${d.asks === 1 ? 'request' : 'requests'} to answer`, 'Someone is waiting for a price', '/admin/catering', 'Answer'] as [string, string, string, string]] : []),
    ...(!d.meals ? [['Add your first meal', 'Your website has nothing to sell yet', '/admin/menu/new', 'Add'] as [string, string, string, string]] : []),
    ...(d.out.size ? [[`${d.out.size} ${d.out.size === 1 ? 'meal is' : 'meals are'} sold out`, `No ${[...new Set(d.out.values())].join(', ').toLowerCase()} left`, '/admin/menu', 'See'] as [string, string, string, string]] : []),
    ...d.low.slice(0, 4).map((s): [string, string, string, string] => [s.name, s.qty <= 0 ? 'Finished' : `${amount(s.qty, s.unit)} left, you wanted a warning at ${amount(s.lowAt, s.unit)}`, '/admin/stock', 'Restock']),
  ];
  const top = Math.max(...d.week.bars.map((b) => b.cents), 1);
  const late = (o: (typeof d.live)[number]) => Math.max(0, Math.floor((now.getTime() - o.paidAt!.getTime()) / 60_000));
  return (
    <div className="flex flex-col gap-9">
      <Live url="/api/live" offlineText="This screen is offline. New orders are not showing. Check the internet." />
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div><h1 className="title text-3xl sm:text-4xl">Good {clock.minutes < 720 ? 'morning' : clock.minutes < 1020 ? 'afternoon' : 'evening'}, {staff.name.split(' ')[0]}</h1><p className="pt-1.5 text-lg text-muted">{date}</p></div>
        <div className="flex gap-2"><Link href="/admin/menu/new" className="btn btn-line">Add a meal</Link><Link href="/admin/till" className="btn btn-main">Open the till</Link></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Takings today" className="flex flex-col gap-6 rounded-[28px] bg-[var(--side)] p-6 text-white sm:p-8 md:flex-row md:gap-10">
          <div className="flex shrink-0 flex-col md:w-60">
            <h2 className="text-lg font-semibold text-white/85">Taken so far today</h2>
            <p className="title tab-nums pt-1 text-6xl tracking-[-0.045em]"><Count value={d.curve.today} money /></p>
            <p className="pt-3 leading-snug text-white/85">{!d.curve.sameTime ? 'Nothing to compare with yet' : <><strong className="text-accent">{whole(Math.abs(gap))} {gap >= 0 ? 'ahead of' : 'behind'}</strong> this time last {weekday}</>}</p>
            <dl className="tab-nums mt-auto grid grid-cols-2 gap-4 pt-7">{([[<Count key="o" value={d.day.orders} />, d.day.orders === 1 ? 'order' : 'orders'], [d.day.orders ? whole(d.day.totalCents / d.day.orders) : 'R0', 'average order']] as [React.ReactNode, string][]).map(([v, k]) => <div key={k} className="flex flex-col-reverse"><dt className="text-white/80">{k}</dt><dd className="text-3xl font-extrabold">{v}</dd></div>)}</dl>
          </div>
          <Pulse points={d.curve.points} open={d.curve.open} close={d.curve.close} now={d.curve.now} today={d.curve.today} day={weekday} />
        </section>
        {star ? (
          <Link href="/admin/sales" className="group relative flex min-h-60 flex-col justify-end overflow-hidden rounded-[28px] bg-[var(--side)] text-white">
            {d.pics.byName.get(star.name) && <img src={`/media/${d.pics.byName.get(star.name)}?w=960`} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />}
            <span className="relative bg-gradient-to-t from-black/85 via-black/65 to-transparent p-5 pt-20"><span className="font-semibold">Best seller {span}</span><span className="title block pt-1 text-2xl">{star.name}</span><span className="tab-nums block pt-1.5">{star.n} sold, {whole(star.cents)}</span></span>
          </Link>
        ) : <Link href="/admin/menu" className="grid min-h-48 place-items-center rounded-[28px] bg-surface p-6 text-center text-lg font-semibold">Your best seller shows here after the first sale</Link>}
      </div>

      <section>
        <div className="flex items-baseline justify-between gap-4 pb-3"><h2 aria-live="polite" className="text-2xl font-extrabold">{d.live.length === 1 ? '1 order' : `${d.live.length} orders`} on the pass</h2><Link href="/admin/orders" className="inline-flex min-h-11 items-center font-bold underline">Open the order board</Link></div>
        {d.live.length ? (
          <ul className="no-bar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:-mx-8 sm:px-8">{d.live.slice(-12).reverse().map((o) => {
            const at = stages.indexOf(o.status), wait = late(o);
            return (
              <li key={o.id} className="w-60 shrink-0 snap-start scroll-mx-8"><Link href="/admin/orders" className={`flex h-full flex-col gap-3 rounded-[22px] p-4 text-ink ${o.channel === 'TILL' ? 'bg-[#cdead7]' : o.type === 'DELIVERY' ? 'bg-[#fbd0d8]' : 'bg-[#fdeba6]'}`}>
                <span className="flex items-baseline justify-between"><strong className="title tab-nums text-2xl">{orderNo(o.number)}</strong><span className="tab-nums font-semibold">{wait < 1 ? 'just now' : `${wait} min`}</span></span>
                <span className="flex items-center gap-3"><Photo id={d.pics.byId.get(o.items[0]?.menuItemId ?? '')} className="size-14 rounded-[14px]" /><span className="min-w-0 leading-tight"><strong className="line-clamp-2">{o.items[0]?.qty} {o.items[0]?.name}</strong>{o.items.length > 1 && <span className="text-[15px]">and {o.items.length - 1} more</span>}</span></span>
                <span className="mt-auto"><span aria-hidden className="mb-2 grid grid-cols-4 gap-1">{stages.map((s, i) => <i key={s} className={`h-1.5 rounded-full ${i <= at ? 'bg-ink' : 'bg-ink/15'}`} />)}</span><span className="flex justify-between gap-2 font-semibold"><span>{said[o.status]}</span><span className="truncate font-medium">{o.name}, {o.tableName || (o.channel === 'TILL' ? 'takeaway' : o.type === 'DELIVERY' ? 'delivery' : 'collection')}</span></span></span>
              </Link></li>
            );
          })}</ul>
        ) : <p className="text-lg text-muted">All clear. New orders appear here on their own.</p>}
      </section>

      <div className="grid gap-x-10 gap-y-9 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section>
          <h2 className="pb-3 text-2xl font-extrabold">Selling {span}</h2>
          {!best.length && <p className="text-muted">Nothing sold yet.</p>}
          <ol>{best.slice(0, 5).map((m) => (
            <li key={m.name} className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-4 border-t border-line py-2.5">
              <Photo id={d.pics.byName.get(m.name)} className="size-13 rounded-[14px]" />
              <span className="min-w-0"><strong className="block truncate">{m.name}</strong><span aria-hidden className="grow-x mt-1.5 block h-2 rounded-full bg-[var(--chart)]" style={{ width: `${(m.n / best[0]!.n) * 100}%` }} /></span>
              <span className="tab-nums text-right leading-tight"><strong className="block">{m.n} sold</strong><span className="text-muted">{whole(m.cents)}</span></span>
            </li>
          ))}</ol>
        </section>
        <div className="flex flex-col gap-9">
          <section>
            <h2 className="pb-3 text-2xl font-extrabold">{jobs.length ? 'Needs you' : 'Nothing needs you'}</h2>
            {jobs.length ? <ul>{jobs.map(([what, why, href, go]) => <li key={what} className="flex items-center justify-between gap-4 border-t border-line py-2.5"><span className="min-w-0"><strong className="block">{what}</strong><span className="text-muted">{why}</span></span><Link href={href} aria-label={`${go}: ${what}`} className="btn btn-line min-h-11 shrink-0">{go}</Link></li>)}</ul> : <p className="text-muted">Stock is fine and every meal can be made.</p>}
          </section>
          <section>
            <div className="flex items-baseline justify-between gap-4"><h2 className="text-2xl font-extrabold">Last 7 days</h2><Link href="/admin/sales" className="inline-flex min-h-11 items-center font-bold underline">{whole(d.week.totalCents)}, see sales</Link></div>
            <ul className="tab-nums flex h-40 items-end gap-2 pt-3">{d.week.bars.map((b, i) => <li key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5 text-sm"><span className="sr-only">{b.label}: {whole(b.cents)}</span><span aria-hidden className={`grow-y w-full rounded-[8px] ${i === d.week.bars.length - 1 ? 'bg-[var(--chart)]' : 'bg-[var(--chart-soft)]'}`} style={{ height: `${Math.max(2, (b.cents / top) * 100)}%`, '--i': i * 3 } as React.CSSProperties} /><span aria-hidden className="text-muted">{b.tick}</span></li>)}</ul>
          </section>
        </div>
      </div>
    </div>
  );
}
