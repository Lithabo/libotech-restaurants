'use client';
import { useEffect, useRef, useState } from 'react';
import { rand } from '@/lib/format';
import { useCart } from './cart';

type Links = [string, string][];
const Bag = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><path d="M5 3h14v18l-2.300-2-2.400 2-2.300-2-2.300 2-2.400-2L5 21zM9 8h6M9 12h6" /></svg>;

/** Always in reach: starts an order, then turns into the way to checkout. */
export function OrderButton() {
  const { count, subtotalCents, ready } = useCart();
  const has = ready && count > 0;
  return (
    <a href={has ? '/checkout' : '/#menu'} aria-label={has ? `Checkout, ${count} ${count === 1 ? 'meal' : 'meals'}, ${rand(subtotalCents)}` : undefined} className="btn tab-nums order-cta min-h-12 gap-2 px-3.5 sm:gap-2.5 text-lg lg:min-h-14 lg:px-6">
      <Bag />{has ? <><span className="max-sm:hidden">{rand(subtotalCents)}</span><span className="grid min-w-7 place-items-center rounded-full bg-hot px-2 text-base leading-7 text-white">{count}</span></> : <span>Order<span className="max-sm:hidden"> now</span></span>}
    </a>
  );
}

export function PhoneMenu({ links, foot }: { links: Links; foot: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open) d?.showModal(); else d?.close(); }, [open]);
  return (
    <div className="lg:hidden">
      <button type="button" aria-label="Open the site menu" aria-expanded={open} onClick={() => setOpen(true)} className="grid size-12 place-items-center"><svg width="28" height="28" viewBox="0 0 28 28" stroke="currentColor" strokeWidth="3.200" strokeLinecap="round" aria-hidden><path d="M4 7h20M4 14h20M4 21h20" /></svg></button>
      <dialog ref={ref} aria-label="Site menu" onClose={() => setOpen(false)} className="m-0 h-dvh max-h-none w-full max-w-none bg-bar text-onbar">
        <div className="flex min-h-full flex-col">
          <div className="flex h-[72px] items-center justify-end px-3"><button type="button" aria-label="Close the site menu" onClick={() => setOpen(false)} className="grid size-12 place-items-center"><svg width="28" height="28" viewBox="0 0 28 28" stroke="currentColor" strokeWidth="3.200" strokeLinecap="round" aria-hidden><path d="m6 6 16 16M22 6 6 22" /></svg></button></div>
          <nav aria-label="Site" className="flex flex-1 flex-col px-5">{links.map(([href, name]) => <a key={href} href={href} onClick={() => setOpen(false)} className="shout border-b border-current/20 py-4 text-5xl">{name}</a>)}</nav>
          <p className="px-5 py-6 text-lg font-semibold">{foot}</p>
          <div className="band" aria-hidden />
        </div>
      </dialog>
    </div>
  );
}
