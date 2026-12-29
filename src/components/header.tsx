'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
    <Link href={has ? '/checkout' : '/#menu'} aria-label={has ? `Checkout, ${count} ${count === 1 ? 'meal' : 'meals'}, ${rand(subtotalCents)}` : undefined} className="btn tab-nums order-cta gap-2 px-4 lg:min-h-14 lg:px-6 lg:text-lg">
      <span className={has ? '' : 'max-[359px]:hidden'}><Bag /></span>{has ? <><span className="max-sm:hidden">{rand(subtotalCents)}</span><span key={count} className="bump grid min-w-7 place-items-center rounded-full bg-onaccent px-2 text-base leading-7 text-accent">{count}</span></> : <span>Order<span className="max-sm:hidden"> now</span></span>}
    </Link>
  );
}

/** Desktop links. The part of the page you are in is marked. */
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
    <nav aria-label="Main" className="flex items-center gap-1 max-lg:hidden">
      {links.map(([href, name]) => <Link key={href} href={href} aria-current={here && href === `/#${here}` ? 'location' : undefined} className="navlink">{name}</Link>)}
    </nav>
  );
}

type Tile = { href: string; name: string; photo: string | null; note?: string };
const Go = () => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d="M4 10h12M11 5l5 5-5 5" /></svg>;
const at = (i: number) => ({ '--i': i }) as React.CSSProperties;

/** The phone menu: the food itself first, then the pages, with the ways to reach the kitchen always in view. */
export function PhoneMenu({ special, sections, links, open: isOpen, status, reach, children }: { special: Tile | null; sections: Tile[]; links: Links; open: boolean; status: string; reach: React.ReactNode; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  // Opens exactly over the header, so the three lines turn into the cross in place.
  const show = (e: React.MouseEvent<HTMLElement>) => { const d = ref.current!; d.style.setProperty('--from', `${Math.max(0, e.currentTarget.closest('header')!.getBoundingClientRect().top)}px`); d.showModal(); setOpen(true); };
  const close = () => ref.current?.close();
  const tile = (x: Tile, i: number, big = false) => (
    <Link key={x.href} href={x.href} onClick={close} style={{ ...at(i), '--tone': x.photo ? 'transparent' : `var(--t${(i % 4) + 1})` } as React.CSSProperties} className={`curtain-link food-tile ${big ? 'col-span-2 h-33' : 'h-24 last:odd:col-span-2'}`}>
      {/* The photos wait until the menu is opened for the first time. */}
      {x.photo && <img src={`/media/${x.photo}?w=480`} alt="" loading="lazy" />}
      <span className={`shout ${big ? 'max-w-[9ch] text-[34px]' : 'text-[23px]'}`}>{x.name}</span>
      {x.note && <span className="shout tab-nums rounded-full bg-accent px-4 py-2 text-[24px] leading-none text-onaccent">{x.note}</span>}
    </Link>
  );
  return (
    <div className="lg:hidden">
      <button type="button" aria-label="Open the site menu" aria-expanded={open} onClick={show} className="grid size-12 place-items-center"><span className="burger" aria-hidden><i /><i /><i /></span></button>
      <dialog ref={ref} aria-label="Site menu" onClose={() => setOpen(false)} className="curtain m-0 max-h-none w-full max-w-none overflow-hidden bg-bar text-onbar">
        <div className="flex h-full flex-col">
          <div className="flex h-[var(--bar-h)] shrink-0 items-center justify-between pr-3 pl-6 sm:pr-7 sm:pl-10">{children}<button type="button" aria-label="Close the site menu" onClick={close} className="grid size-12 place-items-center rounded-full bg-onbar/12"><span className="burger" data-cross aria-hidden><i /><i /><i /></span></button></div>
          <nav aria-label="Site" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-6 [scrollbar-width:none] sm:px-8">
            <div className="grid grid-cols-2 gap-2.5">{special && tile(special, 0, true)}</div>
            <div className="grid grid-cols-2 gap-2.5 pt-2.5">{sections.map((x, i) => tile(x, i + 1))}</div>
            <ul className="grid grid-cols-2 gap-2.5 pt-2.5">{links.map(([href, name], i) => <li key={href} className="last:odd:col-span-2"><Link href={href} onClick={close} style={at(sections.length + 1 + i)} className="curtain-link flex min-h-13 items-center justify-between gap-2 rounded-[18px] bg-onbar/10 px-4 text-[17px] font-bold tracking-[-0.01em]">{name}<Go /></Link></li>)}</ul>
          </nav>
          <div className="shrink-0 rounded-t-[var(--panel)] bg-onbar/10 px-4 pt-3.5 pb-[calc(16px+env(safe-area-inset-bottom))] sm:px-8">
            <p className="flex items-center justify-center gap-2.5 pb-3 font-semibold"><span aria-hidden className={`size-2.5 rounded-full ${isOpen ? 'bg-[#5fd38d]' : 'bg-[#ffb199]'}`} />{status}</p>
            <div onClick={close} className="flex gap-2.5 *:min-h-14 *:flex-1 *:text-lg">{reach}</div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
