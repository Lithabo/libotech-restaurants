'use client';
import { useEffect, useRef, useState } from 'react';
import type { MenuMeal } from '@/lib/menu';
import { rand } from '@/lib/format';
import { MAX_QTY, priceLine } from '@/lib/pricing';
import { useCart } from './cart';

type Picked = { itemId: string; optionIds: string[]; qty: number; note: string };

/** The customer's version adds to their docket. The till passes its own onAdd. */
export function ItemSheet(p: { item: MenuMeal; onClose: () => void }) {
  return <MealSheet {...p} onAdd={useCart().add} />;
}

export function MealSheet({ item, onClose, onAdd, plain }: { item: MenuMeal; onClose: () => void; onAdd: (l: Picked) => void; plain?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<string[]>(() => item.groups.filter((g) => g.min === 1 && g.max === 1).flatMap((g) => g.options.find((o) => o.available)?.id ?? []));
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);

  const toggle = (g: MenuMeal['groups'][number], id: string) =>
    setPicked((p) => {
      if (g.max === 1) return [...p.filter((x) => !g.options.some((o) => o.id === x)), ...(g.min === 0 && p.includes(id) ? [] : [id])];
      return p.includes(id) ? p.filter((x) => x !== id) : [...p, id];
    });

  let total: number | null = null;
  let problem = '';
  try { total = priceLine(item, picked, qty).lineCents; } catch (e) { problem = (e as Error).message; }

  return (
    <dialog ref={ref} onClose={() => setTimeout(onClose, 260)} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-labelledby="meal-name" className="sheet m-0 mt-auto max-h-[94dvh] w-full max-w-none overflow-y-auto bg-surface text-ink backdrop:bg-black/60 sm:m-auto rounded-t-[28px] sm:max-w-xl sm:rounded-[28px]">
      <form method="dialog" onSubmit={(e) => { e.preventDefault(); if (total === null) return; onAdd({ itemId: item.id, optionIds: picked, qty, note }); ref.current?.close(); }}>
        <div className="relative">
          {item.imageId && !plain ? <img src={`/media/${item.imageId}`} alt="" className="h-56 w-full bg-photo object-cover sm:h-80" /> : <div className="h-16" />}
          <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="press absolute top-3 right-3 grid size-12 place-items-center rounded-full bg-surface text-ink shadow-md"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden><path d="M3 3l14 14M17 3L3 17" stroke="currentColor" strokeWidth="2.2" /></svg></button>
        </div>
        <div className="flex flex-col gap-6 p-6">
          <div className="flex flex-col gap-2"><h2 id="meal-name" className="title text-3xl">{item.name}</h2><p className="text-lg text-muted">{item.description}</p></div>
          {item.groups.map((g) => {
            const n = g.options.filter((o) => picked.includes(o.id)).length;
            return (
              <fieldset key={g.id}>
                <legend className="pb-1 text-lg font-bold">{g.name}</legend>
                <p className="pb-2 text-[15px] text-muted">{g.min ? (g.max === 1 ? 'Choose one' : `Choose ${g.min} to ${g.max}`) : g.max === 1 ? 'Optional' : `Optional, up to ${g.max}`}</p>
                {g.options.map((o) => {
                  const on = picked.includes(o.id);
                  return (
                    <label key={o.id} className={`flex min-h-13 items-center gap-4 border-t border-line text-lg ${o.available ? '' : 'text-muted'}`}>
                      <input type={g.max === 1 && g.min === 1 ? 'radio' : 'checkbox'} name={g.id} checked={on} disabled={!o.available || (!on && g.max > 1 && n >= g.max)} onChange={() => toggle(g, o.id)} className="size-6 shrink-0" />
                      <span className="flex-1">{o.name}</span>
                      <span className="tab-nums">{!o.available ? 'Sold out' : o.priceCents ? `+${rand(o.priceCents)}` : ''}</span>
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
          <label className="label">Note for the kitchen<input className="field font-normal" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        </div>
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 bg-surface p-4 shadow-[0_-8px_20px_-12px_rgb(0_0_0/0.4)]">
          <div className="flex items-center rounded-full bg-soft">
            <button type="button" aria-label="One less" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="size-12 text-2xl font-bold">−</button>
            <span aria-live="polite" className="min-w-8 text-center text-xl font-extrabold"><span key={qty} className="tick inline-block">{qty}</span></span>
            <button type="button" aria-label="One more" disabled={qty >= MAX_QTY} onClick={() => setQty(qty + 1)} className="size-12 text-2xl font-bold">+</button>
          </div>
          <button type="submit" disabled={total === null} className="tab-nums btn btn-main min-h-13 flex-1 text-lg">{total === null ? problem : `Add for ${rand(total)}`}</button>
        </div>
      </form>
    </dialog>
  );
}
