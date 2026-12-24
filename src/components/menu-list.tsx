'use client';
import { useEffect, useRef, useState } from 'react';
import type { Menu, MenuMeal } from '@/lib/menu';
import { rand } from '@/lib/format';
import { useCart } from './cart';
import { ItemSheet } from './item-sheet';

export function MenuList({ menu, favourites }: { menu: Menu; favourites: string[] }) {
  const { add } = useCart();
  const [open, setOpen] = useState<MenuMeal | null>(null);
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
    if (m.groups.length) return setOpen(m);
    add({ itemId: m.id, optionIds: [], qty: 1, note: '' });
    setSaid(`${m.name} added to your docket`);
  };
  return (
    <div id="menu" className="scroll-mt-[73px]">
      <nav ref={tabs} aria-label="Menu sections" className="sticky top-[73px] z-10 flex gap-7 overflow-x-auto border-b border-line bg-page px-5 sm:px-8 lg:px-0">
        {menu.map((c) => <a key={c.id} href={`#c-${c.id}`} aria-current={here === c.id ? 'true' : undefined} className={`-mb-px inline-flex min-h-14 shrink-0 items-center border-b-[3px] font-semibold ${here === c.id ? 'border-action' : 'border-transparent text-muted hover:text-onpage'}`}>{c.name}</a>)}
      </nav>
      <p role="status" className="sr-only">{said}</p>
      <div className="flex flex-col gap-14 px-5 pt-9 pb-16 sm:px-8 lg:px-0">
        {menu.map((c) => (
          <section key={c.id} id={`c-${c.id}`} aria-labelledby={`h-${c.id}`} className="scroll-mt-36">
            <h2 id={`h-${c.id}`} className="title pb-5 text-3xl">{c.name}</h2>
            <ul className={`grid gap-x-6 gap-y-5 sm:gap-y-10 ${c.items.length === 1 ? '' : c.items.length % 3 && c.items.length < 5 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-3'}`}>
              {c.items.map((m) => (
                <li key={m.id} className={`flex flex-row-reverse gap-4 border-b border-line pb-5 text-ink sm:border-0 sm:pb-0 ${c.items.length === 1 ? 'sm:flex-row sm:gap-8' : 'sm:flex-col'}`}>
                  <div className={`relative w-28 shrink-0 self-start ${c.items.length === 1 ? 'sm:w-[calc(50%-12px)]' : 'sm:w-full'}`}>
                    {m.imageId ? <img src={`/media/${m.imageId}`} srcSet={`/media/${m.imageId}?w=480 480w, /media/${m.imageId} 900w`} sizes="(max-width: 640px) 112px, (max-width: 1024px) 50vw, 440px" alt="" loading="lazy" className={`aspect-square w-full rounded-lg bg-photo object-cover sm:aspect-4/3 ${m.available ? '' : 'opacity-60 grayscale'}`} /> : <div className="aspect-square w-full rounded-lg bg-soft sm:aspect-4/3" />}
                    {favourites.includes(m.id) && m.available && <span className="absolute top-2.5 left-2.5 hidden rounded-full bg-surface px-3 py-1 text-sm font-semibold sm:block">Most ordered</span>}
                  </div>
                  <div className={`flex min-w-0 flex-1 flex-col gap-1 ${c.items.length === 1 ? 'sm:justify-center' : ''}`}>
                    <h3 className="text-lg leading-snug font-bold">{m.name}</h3>
                    {favourites.includes(m.id) && m.available && <p className="text-sm font-semibold text-action sm:hidden">Most ordered</p>}
                    <p className="text-[15px] leading-normal text-muted">{m.description}</p>
                    <div className={`flex items-center justify-between gap-3 pt-3 ${c.items.length === 1 ? 'mt-auto sm:mt-2' : 'mt-auto'}`}>
                      <span className="tab-nums text-lg font-bold">{rand(m.priceCents)}</span>
                      {m.available ? <button type="button" onClick={() => tap(m)} aria-label={m.groups.length ? `Choose options for ${m.name}` : `Add ${m.name}`} className="btn btn-main min-h-11 px-6 py-1.5">Add</button> : <span className="font-semibold text-alert">Sold out</span>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {open && <ItemSheet key={open.id} item={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
