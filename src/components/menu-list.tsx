'use client';
import { useState } from 'react';
import type { Menu, MenuMeal } from '@/lib/menu';
import { rand } from '@/lib/format';
import { useCart } from './cart';
import { ItemSheet } from './item-sheet';

export function MenuList({ menu }: { menu: Menu }) {
  const { add } = useCart();
  const [open, setOpen] = useState<MenuMeal | null>(null);
  const [said, setSaid] = useState('');
  const tap = (m: MenuMeal) => {
    if (m.groups.length) return setOpen(m);
    add({ itemId: m.id, optionIds: [], qty: 1, note: '' });
    setSaid(`${m.name} added to your docket`);
  };
  return (
    <div id="menu">
      <nav aria-label="Menu sections" className="sticky top-[73px] z-10 flex gap-2 overflow-x-auto bg-page px-4 py-3 sm:px-8 lg:px-10">
        {menu.map((c) => <a key={c.id} href={`#c-${c.id}`} className="inline-flex min-h-11 shrink-0 items-center rounded-ui border-2 border-onpage px-4 font-bold hover:bg-onpage hover:text-page">{c.name}</a>)}
      </nav>
      <p role="status" className="sr-only">{said}</p>
      <div className="flex flex-col gap-10 px-4 pt-4 pb-32 sm:px-8 lg:px-10 lg:pb-16">
        {menu.map((c) => (
          <section key={c.id} id={`c-${c.id}`} aria-labelledby={`h-${c.id}`} className="scroll-mt-36">
            <h2 id={`h-${c.id}`} className="title pb-4 text-3xl sm:text-4xl">{c.name}</h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,380px),1fr))] gap-4">
              {c.items.map((m) => (
                <li key={m.id} className="flex min-h-40 bg-surface text-ink">
                  {m.imageId && <img src={`/media/${m.imageId}`} alt="" loading="lazy" className={`w-[34%] max-w-40 shrink-0 object-cover ${m.available ? '' : 'grayscale'}`} />}
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4">
                    <h3 className="text-xl leading-tight font-extrabold">{m.name}</h3>
                    <p className="text-[15px] leading-snug text-muted">{m.description}</p>
                    <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                      <span className="tab-nums text-xl font-extrabold">{rand(m.priceCents)}</span>
                      {m.available ? <button type="button" onClick={() => tap(m)} aria-label={m.groups.length ? `Choose options for ${m.name}` : `Add ${m.name}`} className="btn btn-main min-h-11 py-2">{m.groups.length ? 'Choose' : 'Add'}</button> : <span className="font-bold text-alert">Sold out</span>}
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
