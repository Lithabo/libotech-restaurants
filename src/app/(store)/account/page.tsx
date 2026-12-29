import Link from 'next/link';
import { Details, OrderAgain, SignIn } from './client';
import { leave } from '../actions';
import { currentCustomer } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { dayAndTime, orderNo, rand } from '@/lib/format';
import { pointsBalance } from '@/lib/orders';
import { getTenant } from '@/lib/tenant';

export const metadata = { title: 'Your orders' };

export default async function Account() {
  const [t, me] = await Promise.all([getTenant(), currentCustomer()]);
  if (!me) return <SignIn />;
  const d = await withTenant(t.id, async (tx) => ({
    points: await pointsBalance(tx, me.id),
    orders: await tx.order.findMany({ where: { customerId: me.id, paidAt: { not: null } }, orderBy: { paidAt: 'desc' }, take: 30, include: { items: true } }),
  }));
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="title text-5xl">{me.name ? `Hello, ${me.name.split(' ')[0]}` : 'Hello'}</h1>
        <form action={leave}><button className="btn btn-line">Sign out</button></form>
      </div>
      <section className="flex flex-wrap items-baseline gap-x-5 gap-y-1 rounded-[28px] bg-soft p-7 text-ink"><h2 className="sr-only">Points</h2><p className="title tab-nums text-6xl">{d.points}</p><p className="text-xl">points, worth {rand(d.points * t.pointValueCents)} off your next order</p></section>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex flex-col gap-4">
          <h2 className="title text-3xl">Past orders</h2>
          {!d.orders.length && <p className="text-lg">Your orders show here after your first one. <Link className="font-bold underline" href="/#menu">Open the menu</Link></p>}
          {d.orders.map((o) => (
            <article key={o.id} className="flex flex-col gap-3 rounded-[24px] border border-line bg-surface p-6 text-ink">
              <div className="flex justify-between gap-4"><h3 className="text-xl font-bold">No. {orderNo(o.number)}</h3><span className="tab-nums text-xl font-bold">{rand(o.totalCents)}</span></div>
              <p>{dayAndTime(o.paidAt!)}{o.status === 'DECLINED' ? ', declined and refunded' : ''}</p>
              <p className="text-muted">{o.items.map((i) => `${i.qty} ${i.name}`).join(', ')}</p>
              <div className="flex flex-wrap gap-3"><OrderAgain lines={o.items.map((i) => ({ itemId: i.menuItemId, optionIds: i.optionIds, qty: i.qty, note: i.note }))} /><Link className="btn btn-line" href={`/track/${o.token}`}>See details</Link></div>
            </article>
          ))}
        </section>
        <Details name={me.name} phone={me.phone} email={me.email} marketing={me.marketingOptIn} />
      </div>
    </div>
  );
}
