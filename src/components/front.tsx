'use client';
import { useState } from 'react';
import type { Menu, MenuMeal } from '@/lib/menu';
import { rand } from '@/lib/format';
import { useCart } from './cart';
import { Chat, mealChat } from './social';
import { ItemSheet } from './item-sheet';

/** Big ways into the menu, one per section, each with its first photo. */
export function Cravings({ menu }: { menu: Menu }) {
  return (
    <section aria-labelledby="crave" className="mx-auto max-w-[1440px] py-14 lg:px-12 lg:py-20">
      <h2 id="crave" data-reveal className="shout shout-lg px-5 pb-7 sm:px-8 lg:px-0">What are you craving?</h2>
      <ul className="flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:px-8 lg:gap-5 lg:px-0">
        {menu.map((c, i) => {
          const photo = c.items.find((m) => m.imageId)?.imageId;
          return (
            <li key={c.id} data-reveal className="w-[62vw] max-w-72 shrink-0 snap-start scroll-ml-5 lg:w-auto lg:max-w-none lg:flex-1">
              <a href={`#c-${c.id}`} className="crave group" style={{ '--tone': `var(--t${(i % 4) + 1})` } as React.CSSProperties}>
                <span className="crave-name"><span className="shout shout-md">{c.name}</span><svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d="M17 5v23M7 19l10 10 10-10" /></svg></span>
                {photo && <span className="crave-dome"><img src={`/media/${photo}`} srcSet={`/media/${photo}?w=480 480w, /media/${photo} 900w`} sizes="(max-width: 1024px) 62vw, 340px" alt="" loading="lazy" className="dish" /></span>}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The one special an owner picks under Settings. */
export function Special({ item, title, text, imageId, chat }: { chat: { name: string; whatsapp: string } | null; item: MenuMeal; title: string; text: string; imageId: string | null }) {
  const { add } = useCart();
  const [open, setOpen] = useState(0);
  const [done, setDone] = useState(false);
  const photo = imageId ?? item.imageId;
  return (
    <section id="special" aria-labelledby="special-h" className="inset-panel scroll-mt-[var(--head)] bg-pop text-onpop">
      <div className="mx-auto grid max-w-[1600px] items-center lg:min-h-[600px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div data-reveal className="flex flex-col items-start gap-5 px-6 pt-10 pb-8 lg:py-16 lg:pr-0 lg:pl-[clamp(32px,5vw,72px)]">
          <h2 id="special-h" className="shout shout-xl text-balance">{title || item.name}</h2>
          <p className="max-w-[36ch] text-xl leading-snug font-semibold lg:text-2xl">{text || item.description}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4 pt-1">
            <span className="shout tab-nums rounded-full bg-hot px-6 py-3.5 text-[32px] leading-none text-white">{rand(item.priceCents)}</span>
            {item.available ? chat ? <a {...mealChat(chat, item.name)} className="btn min-h-15 bg-[var(--cta,var(--foot))] px-8 text-xl text-[var(--oncta,var(--onfoot))] hover:brightness-125"><Chat />Order on WhatsApp</a> : <button type="button" onClick={() => { if (item.groups.length) return setOpen(Date.now()); add({ itemId: item.id, optionIds: [], qty: 1, note: '' }); setDone(true); }} className="btn min-h-15 bg-[var(--cta,var(--foot))] px-9 text-xl text-[var(--oncta,var(--onfoot))] hover:brightness-125">Get this special</button> : <span className="text-xl font-bold">Sold out for now</span>}
            <span role="status" className="sr-only">{done ? `${item.name} added to your docket` : ''}</span>
          </div>
        </div>
        {photo && <div data-reveal="photo" className="h-full overflow-hidden"><img src={`/media/${photo}`} srcSet={`/media/${photo}?w=960 960w, /media/${photo} 1260w`} sizes="(max-width: 1024px) 100vw, 920px" alt="" loading="lazy" className="drift aspect-4/3 h-full w-full object-cover [mask-image:linear-gradient(to_bottom,transparent,#000_12%)] lg:aspect-auto lg:max-h-[720px] lg:[mask-image:linear-gradient(to_right,transparent,#000_8%)]" /></div>}
      </div>
      {open > 0 && <ItemSheet key={open} item={item} onClose={() => setOpen((now) => (now === open ? 0 : now))} />}
    </section>
  );
}
