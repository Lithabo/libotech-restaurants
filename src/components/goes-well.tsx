'use client';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { MenuMeal } from '@/lib/menu';
import { rand } from '@/lib/format';
import { useCart } from './cart';
import { ItemSheet } from './item-sheet';

/** "Goes well with your order", from what customers here have bought together. */
export function GoesWell() {
  const { ideas, add } = useCart();
  const [open, setOpen] = useState<{ meal: MenuMeal; at: number } | null>(null);
  const [said, setSaid] = useState('');
  const tap = (m: MenuMeal) => {
    if (m.groups.length) return setOpen({ meal: m, at: Date.now() });
    add({ itemId: m.id, optionIds: [], qty: 1, note: '' });
    setSaid(`${m.name} added to your docket`);
  };
  return (
    <>
      <p role="status" className="sr-only">{said}</p>
      {ideas.length > 0 && (
        <section aria-label="Goes well with your order" className="py-4">
          <h3 className="pb-1 text-lg font-bold">Goes well with your order</h3>
          <ul>{ideas.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-1.5">
              {m.imageId ? <img src={`/media/${m.imageId}?w=480`} alt="" loading="lazy" className="size-13 shrink-0 rounded-[14px] bg-photo object-cover" /> : <span aria-hidden className="size-13 shrink-0 rounded-[14px] bg-soft" />}
              <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{m.name}</span><span className="tab-nums text-[15px] text-muted">{rand(m.priceCents)}</span></span>
              <button type="button" onClick={() => tap(m)} aria-label={m.groups.length ? `${m.name}, choose options` : `${m.name}, add to your order`} className="press grid size-11 shrink-0 place-items-center rounded-full bg-soft text-xl font-semibold hover:bg-line">+</button>
            </li>
          ))}</ul>
        </section>
      )}
      {/* Drawn outside the docket: the checkout is a form, and this sheet is a form of its own. */}
      {open && createPortal(<div onSubmit={(e) => e.stopPropagation()}><ItemSheet key={open.at} item={open.meal} onClose={() => setOpen((now) => (now === open ? null : now))} /></div>, document.body)}
    </>
  );
}
