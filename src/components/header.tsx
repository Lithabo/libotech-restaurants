'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { rand } from '@/lib/format';
import type { Menu } from '@/lib/menu';
import { useCart } from './cart';
import { Ink } from './motion';

type Links = [string, string][];
const Bag = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><path d="M5 3h14v18l-2.300-2-2.400 2-2.300-2-2.300 2-2.400-2L5 21zM9 8h6M9 12h6" /></svg>;

/** Always in reach: starts an order, then turns into the way to checkout. */
export function OrderButton() {
  const { count, subtotalCents, ready } = useCart();
  const has = ready && count > 0;
  return (
    <Link href={has ? '/checkout' : '/#menu'} aria-label={has ? `Checkout, ${count} ${count === 1 ? 'meal' : 'meals'}, ${rand(subtotalCents)}` : undefined} className="btn tab-nums order-cta min-h-12 gap-2 px-3.5 sm:gap-2.5 text-lg lg:min-h-14 lg:px-6">
      <Bag />{has ? <><span className="max-sm:hidden">{rand(subtotalCents)}</span><span key={count} className="bump grid min-w-7 place-items-center rounded-full bg-hot px-2 text-base leading-7 text-white">{count}</span></> : <span>Order<span className="max-sm:hidden"> now</span></span>}
    </Link>
  );
}

/** Desktop links, with a line that glides to the part of the page you are in. */
export function MainNav({ links, menu, price }: { links: Links; menu: Menu; price?: number }) {
  const path = usePathname();
  const [here, setHere] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setHere(''); setOpen(false);
    if (path !== '/') return;
    const spots = links.flatMap(([href]) => document.getElementById(href.slice(2)) ?? []);
    const seen = new IntersectionObserver((es) => es.forEach((e) => setHere((now) => (e.isIntersecting ? e.target.id : now === e.target.id ? '' : now))), { rootMargin: '-35% 0px -60% 0px' });
    spots.forEach((el) => seen.observe(el));
    return () => seen.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return (
    <nav aria-label="Main" className="relative -ml-2 hidden items-center lg:flex xl:gap-2">
      {links.map(([href, name], i) => {
        const link = <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={here && href === `/#${here}` ? 'location' : undefined} className="navlink title inline-flex min-h-12 items-center px-2 whitespace-nowrap text-[length:var(--nav-s)] xl:px-3 xl:text-[length:var(--nav)]">{name}{href === '/#special' && price ? <span aria-hidden className="sticker tab-nums max-xl:hidden">{rand(price)}</span> : null}</Link>;
        if (i) return link;
        // The menu link also opens a photo panel: on hover for a mouse, or with the arrow button by touch and keyboard.
        return (
          <div key={href} ref={box} className="contents" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen(true); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false); }} onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector('button')?.focus(); } }} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
            {link}
            <button type="button" aria-label="Show the menu sections" aria-expanded={open} aria-controls="menu-panel" onClick={() => setOpen(!open)} className="-ml-2 grid h-12 w-8 place-items-center xl:-ml-3"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}><path d="m3 6 5 5 5-5" /></svg></button>
            <div id="menu-panel" className="panel" data-open={open} inert={!open}>
              <ul>{menu.map((c, n) => {
                const photo = c.items.find((m) => m.imageId)?.imageId;
                return <li key={c.id} style={{ '--i': n } as React.CSSProperties}><Link href={`/#c-${c.id}`} onClick={() => setOpen(false)} className="zoom">{photo && <span className="block overflow-hidden rounded-lg bg-photo"><img src={`/media/${photo}`} srcSet={`/media/${photo}?w=480 480w, /media/${photo} 900w`} sizes="190px" alt="" loading="lazy" className="dish aspect-4/3 w-full object-cover" /></span>}<span className="title pt-2 text-xl">{c.name}</span><span className="text-sm text-muted">from {rand(Math.min(...c.items.map((m) => m.priceCents)))}</span></Link></li>;
              })}</ul>
            </div>
          </div>
        );
      })}
      <Ink on={here} className="bottom-1 h-1 bg-current" />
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
