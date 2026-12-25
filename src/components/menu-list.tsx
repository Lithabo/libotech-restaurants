'use client';
import { Ink } from './motion';
import { useEffect, useRef, useState } from 'react';
import type { Menu, MenuMeal } from '@/lib/menu';
import { rand } from '@/lib/format';
import { useCart } from './cart';
import { ItemSheet } from './item-sheet';

export function MenuList({ menu, favourites }: { menu: Menu; favourites: string[] }) {
  const { add, just } = useCart();
  const [open, setOpen] = useState<{ meal: MenuMeal; at: number } | null>(null);
  const [said, setSaid] = useState('');
  const [here, setHere] = useState(menu[0]?.id ?? '');
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setHere(e.target.id.slice(2))), { rootMargin: '-30% 0px -60% 0px' });
    menu.forEach((c) => { const el = document.getElementById(`c-${c.id}`); if (el) seen.observe(el); });
    return () => seen.disconnect();
  }, [menu]);
  // Slides the tab bar itself, never the page, to keep the current section in sight.
  useEffect(() => { const bar = tabs.current; const tab = bar?.querySelector<HTMLElement>('[aria-current]'); if (bar && tab) bar.scrollTo({ left: tab.offsetLeft - 24, behavior: 'smooth' }); }, [here]);
  const tap = (m: MenuMeal) => {
    if (m.groups.length) return setOpen({ meal: m, at: Date.now() });
    add({ itemId: m.id, optionIds: [], qty: 1, note: '' });
    setSaid(`${m.name} added to your docket`);
  };
  return (
    <div id="menu" className="scroll-mt-[calc(var(--head)+12px)]">
      <h2 className="shout shout-lg px-5 pb-4 sm:px-8 lg:px-0">The menu</h2>
      <nav ref={tabs} aria-label="Menu sections" className="sticky top-[var(--head)] z-10 flex gap-7 overflow-x-auto border-b border-line bg-page px-5 sm:px-8 lg:px-0">
        {menu.map((c) => <a key={c.id} href={`#c-${c.id}`} aria-current={here === c.id ? 'true' : undefined} className={`inline-flex min-h-14 shrink-0 items-center text-lg font-bold transition-colors duration-200 ${here === c.id ? '' : 'text-muted hover:text-onpage'}`}>{c.name}</a>)}
        <Ink on={here} className="bottom-0 h-1 bg-hot" />
      </nav>
      <p role="status" className="sr-only">{said}</p>
      <div className="flex flex-col gap-14 px-5 pt-9 pb-16 sm:px-8 lg:px-0">
        {menu.map((c) => (
          <section key={c.id} id={`c-${c.id}`} aria-labelledby={`h-${c.id}`} className="scroll-mt-40">
            <h3 id={`h-${c.id}`} className="title pb-5 text-4xl">{c.name}</h3>
            <ul className={`grid gap-x-6 gap-y-5 sm:gap-y-10 ${c.items.length === 1 ? '' : c.items.length % 3 && c.items.length < 5 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-3'}`}>
              {c.items.map((m) => (
                <li key={m.id} data-reveal className={`zoom flex flex-row-reverse gap-4 border-b border-line pb-5 text-ink sm:border-0 sm:pb-0 ${c.items.length === 1 ? 'sm:flex-row sm:gap-8' : 'sm:flex-col'}`}>
                  <div className={`relative w-28 max-[359px]:w-24 shrink-0 self-start ${c.items.length === 1 ? 'sm:w-[calc(50%-12px)]' : 'sm:w-full'}`}>
                    {m.imageId ? <span className="block overflow-hidden rounded-xl bg-photo"><img src={`/media/${m.imageId}`} srcSet={`/media/${m.imageId}?w=480 480w, /media/${m.imageId} 900w`} sizes="(max-width: 640px) 112px, (max-width: 1024px) 50vw, 440px" alt="" loading="lazy" className={`dish aspect-square w-full object-cover sm:aspect-4/3 ${m.available ? '' : 'opacity-60 grayscale'}`} /></span> : <div className="aspect-square w-full rounded-xl bg-soft sm:aspect-4/3" />}
                    {favourites.includes(m.id) && m.available && <span className="absolute top-2.5 left-2.5 hidden -rotate-2 rounded-ui bg-hot px-3 py-1 text-sm font-bold text-white sm:block">Most ordered</span>}
                  </div>
                  <div className={`flex min-w-0 flex-1 flex-col gap-1 ${c.items.length === 1 ? 'sm:justify-center' : ''}`}>
                    <h4 className="text-xl leading-snug font-extrabold">{m.name}</h4>
                    {favourites.includes(m.id) && m.available && <p className="text-sm font-bold text-hot sm:hidden">Most ordered</p>}
                    <p className="text-[15px] leading-normal text-muted">{m.description}</p>
                    <div className={`flex items-center justify-between gap-3 pt-3 ${c.items.length === 1 ? 'mt-auto sm:mt-2' : 'mt-auto'}`}>
                      <span className="title tab-nums text-2xl">{rand(m.priceCents)}</span>
                      {m.available ? <button type="button" onClick={() => tap(m)} aria-label={m.groups.length ? `Choose options for ${m.name}` : `Add ${m.name}`} className="btn btn-main min-h-11 min-w-24 px-5 py-1.5 text-lg">{just === m.id ? <span className="tick inline-flex items-center gap-1.5"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden><path className="draw" pathLength="1" d="m3 9.500 4 4 8-9" /></svg>Added</span> : 'Add'}</button> : <span className="font-semibold text-alert">Sold out</span>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {open && <ItemSheet key={open.at} item={open.meal} onClose={() => setOpen((now) => (now === open ? null : now))} />}
    </div>
  );
}
