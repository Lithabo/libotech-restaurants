'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { keptOrders, type KeptOrder } from '@/components/keep-order';
import { dayAndTime, orderNo, rand } from '@/lib/format';
import { priceBaskets, type BasketView } from './market-actions';

type Saved = { slug: string; lines: { itemId: string; optionIds: string[]; qty: number }[] };
/** Every kitchen keeps its own docket on this phone. This reads them all. */
function baskets(): Saved[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith('docket:')).flatMap((k) => {
      const lines = (JSON.parse(localStorage.getItem(k) ?? '{}') as { lines?: Saved['lines'] }).lines ?? [];
      return lines.length ? [{ slug: k.slice(7), lines: lines.map(({ itemId, optionIds, qty }) => ({ itemId, optionIds, qty })) }] : [];
    });
  } catch { return []; }
}

export function BasketLink() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const count = () => setN(baskets().flatMap((b) => b.lines).reduce((a, l) => a + l.qty, 0));
    count();
    window.addEventListener('docket', count);
    window.addEventListener('storage', count);
    return () => { window.removeEventListener('docket', count); window.removeEventListener('storage', count); };
  }, []);
  return (
    <Link href="/basket" className="btn btn-main tab-nums px-4 whitespace-nowrap sm:px-6" aria-label={`Basket, ${n} ${n === 1 ? 'meal' : 'meals'}`}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2.500 8h15l-1.600 8.200a1.600 1.600 0 0 1-1.600 1.300H5.700a1.600 1.600 0 0 1-1.600-1.300zM6.500 8l2-5M13.500 8l-2-5" /></svg>
      <span className="max-sm:sr-only">Basket</span>{n > 0 && <span key={n} className="tick grid min-w-6 place-items-center rounded-full bg-accent px-1.5 text-[15px] text-onaccent">{n}</span>}
    </Link>
  );
}

export function Baskets() {
  const [list, setList] = useState<BasketView[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { const b = baskets(); if (!b.length) setList([]); else priceBaskets(b).then(setList, () => setFailed(true)); }, []);
  const empty = (slug: string) => { try { localStorage.removeItem(`docket:${slug}`); } catch { /* stays until the next visit */ } window.dispatchEvent(new Event('docket')); setList((l) => l?.filter((b) => b.slug !== slug) ?? null); };
  if (failed) return <p role="alert" className="text-lg font-semibold text-alert">Your basket did not load. Check your connection and open this page again.</p>;
  if (!list) return <p role="status" className="text-lg text-muted">Getting today&apos;s prices</p>;
  if (!list.length) return <div className="flex flex-col items-start gap-5"><p className="text-lg">Nothing in here yet. Pick a meal from any kitchen.</p><Link href="/search" className="btn btn-main">Find food</Link></div>;
  return (
    <div className="flex flex-col gap-6">
      {list.length > 1 && <p className="rounded-[20px] bg-[#fbe38c] px-5 py-4 text-lg text-[#0f2620]">You have meals from {list.length} kitchens. Each kitchen cooks and delivers its own food, so you pay for each one separately.</p>}
      {list.map((b) => (
        <section key={b.slug} aria-labelledby={`b-${b.slug}`} className="slip p-6 sm:p-8">
          <div className="flex items-baseline justify-between gap-4"><h2 id={`b-${b.slug}`} className="title text-2xl">{b.name}</h2><button type="button" onClick={() => empty(b.slug)} aria-label={`Remove everything from ${b.name}`} className="min-h-11 font-semibold underline underline-offset-4">Remove</button></div>
          {b.changed && <p className="py-2 font-semibold text-alert">Something here is sold out or has changed. Open the menu to fix it.</p>}
          <ul className="tab-nums py-3 text-lg">{b.meals.map((m, i) => <li key={i} className="border-t border-line py-3"><span className="flex justify-between gap-4"><span>{m.qty} {m.name}</span><span>{rand(m.cents)}</span></span>{m.detail && <span className="text-[15px] text-muted">{m.detail}</span>}</li>)}</ul>
          <p className="tab-nums flex items-baseline justify-between border-t border-line pt-4 text-lg font-semibold">Meals <span className="title text-3xl">{rand(b.totalCents)}</span></p>
          <div className="flex flex-wrap gap-3 pt-5"><Link href={`/k/${b.slug}`} className="btn btn-line flex-1">Change or add meals</Link>{!b.changed && <Link href={`/k/${b.slug}/checkout`} className="btn btn-main flex-1 whitespace-nowrap">Go to checkout</Link>}</div>
        </section>
      ))}
    </div>
  );
}

export function OrderList() {
  const [list, setList] = useState<KeptOrder[] | null>(null);
  useEffect(() => setList(keptOrders()), []);
  if (!list) return null;
  if (!list.length) return <div className="flex flex-col items-start gap-5"><p className="text-lg">Orders you pay for on this phone or computer show here.</p><Link href="/search" className="btn btn-main">Find food</Link></div>;
  return (
    <ul className="flex flex-col gap-3">
      {list.map((o) => <li key={o.token}><Link href={`/k/${o.slug}/track/${o.token}`} className="slip press flex flex-wrap items-center justify-between gap-x-6 gap-y-1 p-5 hover:bg-soft"><span><strong className="title block text-xl">{o.kitchen}</strong><span className="tab-nums text-muted">No. {orderNo(o.number)}, {dayAndTime(new Date(o.at))}</span></span><span className="tab-nums text-lg font-semibold">{rand(o.totalCents)}</span></Link></li>)}
    </ul>
  );
}
