'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { rand } from '@/lib/format';
import { useCart } from './cart';
import { Ink } from './motion';

type Links = [string, string][];
const Bag = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><path d="M5 3h14v18l-2.300-2-2.400 2-2.300-2-2.300 2-2.400-2L5 21zM9 8h6M9 12h6" /></svg>;

/** Always in reach: starts an order, then turns into the way to checkout. */
export function OrderButton() {
  const { count, subtotalCents, ready } = useCart();
  const has = ready && count > 0;
  return (
    <Link href={has ? '/checkout' : '/#menu'} aria-label={has ? `Checkout, ${count} ${count === 1 ? 'meal' : 'meals'}, ${rand(subtotalCents)}` : undefined} className="btn tab-nums order-cta h-full gap-2 rounded-none px-3.5 text-lg sm:gap-2.5 sm:px-6">
      <span className={has ? '' : 'max-[359px]:hidden'}><Bag /></span>{has ? <><span className="max-sm:hidden">{rand(subtotalCents)}</span><span key={count} className="bump grid min-w-7 place-items-center rounded-full bg-onaccent px-2 text-base leading-7 text-accent">{count}</span></> : <span>Order<span className="max-sm:hidden"> now</span></span>}
    </Link>
  );
}

/** The same thing on wide screens: the whole right end of the header. */
export function OrderBlock() {
  const { count, subtotalCents, ready } = useCart();
  const has = ready && count > 0;
  return (
    <Link href={has ? '/checkout' : '/#menu'} aria-label={has ? `Checkout, ${count} ${count === 1 ? 'meal' : 'meals'}, ${rand(subtotalCents)}` : undefined} className="order-cta text-center -outline-offset-8 transition-[filter] duration-200">
      <span className="bar-hold justify-center">
        {has ? <span className="flex flex-col items-center gap-2"><span className="shout text-[calc(var(--name)*0.78)]">Checkout</span><span className="tab-nums flex items-center gap-2 text-lg font-bold"><span key={count} className="bump grid min-w-7 place-items-center rounded-full bg-onaccent px-2 text-base leading-7 text-accent">{count}</span>{rand(subtotalCents)}</span></span> : <span className="shout text-[calc(var(--name)*0.9)]">Order{' '}<br />now</span>}
      </span>
    </Link>
  );
}

/** Desktop links, with a line that glides to the part of the page you are in. */
export function MainNav({ links }: { links: Links }) {
  const path = usePathname();
  const [here, setHere] = useState('');
  useEffect(() => {
    setHere('');
    if (path !== '/') return;
    const spots = links.flatMap(([href]) => document.getElementById(href.slice(2)) ?? []);
    const seen = new IntersectionObserver((es) => es.forEach((e) => setHere((now) => (e.isIntersecting ? e.target.id : now === e.target.id ? '' : now))), { rootMargin: '-35% 0px -60% 0px' });
    spots.forEach((el) => seen.observe(el));
    return () => seen.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return (
    <nav aria-label="Main" className="relative -ml-2 flex h-[var(--head)] items-stretch xl:-ml-4 xl:gap-2">
      {links.map(([href, name]) => <Link key={href} href={href} aria-current={here && href === `/#${here}` ? 'location' : undefined} className="navlink title inline-flex items-center px-2 text-[length:var(--nav)] whitespace-nowrap -outline-offset-4 xl:px-4">{name}</Link>)}
      <Ink on={here} className="bottom-0 h-1.5 bg-current" />
    </nav>
  );
}

export function PhoneMenu({ links, foot, children }: { links: Links; foot: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  // Opens exactly over the header, so the three lines turn into the cross in place.
  const show = (e: React.MouseEvent<HTMLElement>) => { const d = ref.current!; d.style.setProperty('--from', `${Math.max(0, e.currentTarget.closest('header')!.getBoundingClientRect().top)}px`); d.showModal(); setOpen(true); };
  const close = () => ref.current?.close();
  return (
    <div className="lg:hidden">
      <button type="button" aria-label="Open the site menu" aria-expanded={open} onClick={show} className="grid size-12 place-items-center"><span className="burger" aria-hidden><i /><i /><i /></span></button>
      <dialog ref={ref} aria-label="Site menu" onClose={() => setOpen(false)} className="curtain m-0 max-h-none w-full max-w-none bg-bar text-onbar">
        <div className="flex min-h-full flex-col">
          <div className="flex h-[72px] shrink-0 items-center justify-between px-5 sm:px-8">{children}<button type="button" aria-label="Close the site menu" onClick={close} className="grid size-12 place-items-center"><span className="burger" data-cross aria-hidden><i /><i /><i /></span></button></div>
          <nav aria-label="Site" className="flex flex-1 flex-col px-5 sm:px-8">{links.map(([href, name], i) => <Link key={href} href={href} onClick={close} style={{ '--i': i } as React.CSSProperties} className="curtain-link shout border-b border-current/20 py-4 text-5xl">{name}</Link>)}</nav>
          <p className="px-5 py-6 text-lg font-semibold sm:px-8">{foot}</p>
          <div className="band" aria-hidden />
        </div>
      </dialog>
    </div>
  );
}
