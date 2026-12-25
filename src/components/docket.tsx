'use client';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { rand } from '@/lib/format';
import { useCart } from './cart';

const Step = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-label={label} onClick={onClick} className="press grid size-11 place-items-center rounded-full bg-soft text-xl font-semibold hover:bg-line">{children}</button>
);

export function ModePicker({ delivery, collection }: { delivery: boolean; collection: boolean }) {
  const { mode, setMode } = useCart();
  const options = [['DELIVERY', 'Delivery', delivery], ['COLLECTION', 'Collection', collection]] as const;
  return (
    <div role="group" aria-label="How do you want your order" className="relative grid grid-cols-2 gap-1 rounded-ui bg-soft p-1">
      <span aria-hidden className={`absolute inset-y-1 left-1 w-[calc(50%-6px)] rounded-[4px] bg-ink transition-transform duration-[260ms] ease-smooth ${mode === 'COLLECTION' ? 'translate-x-[calc(100%+4px)]' : ''}`} />
      {options.map(([value, text, on]) => (
        <button key={value} type="button" disabled={!on} aria-pressed={mode === value} onClick={() => setMode(value)} className={`min-h-11 relative rounded-[4px] font-semibold transition-colors duration-200 ${mode === value ? 'text-surface' : 'hover:bg-line'}`}>{text}</button>
      ))}
    </div>
  );
}

export function DocketLines() {
  const { lines, setQty, ready } = useCart();
  if (ready && !lines.length) return <p className="py-6 text-lg">Nothing on the docket yet. Tap Add on any meal to start.</p>;
  return (
    <ul className="tab-nums">
      <AnimatePresence initial={false}>
        {lines.map((l) => (
          <motion.li
            key={l.key}
            initial={{ height: 0, clipPath: 'inset(0 0 100% 0)' }}
            animate={{ height: 'auto', clipPath: 'inset(0 0 0% 0)' }}
            exit={{ height: 0, clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.3, ease: [0.22, 0.8, 0.2, 1] }}
            className="overflow-hidden border-b border-line"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-3">
              <span className="text-lg font-semibold">{l.item.name}</span>
              <span className="text-right text-lg font-semibold">{l.problem ? '' : rand(l.lineCents)}</span>
              <span className={`self-center text-[15px] ${l.problem ? 'font-bold text-alert' : 'text-muted'}`}>{l.problem ?? (l.detail || `${rand(l.unitCents)} each`)}</span>
              <span className="inline-flex items-center gap-1 self-start">
                <Step label={`One less ${l.item.name}`} onClick={() => setQty(l.key, l.qty - 1)}>−</Step>
                <span key={l.qty} className="tick min-w-7 text-center font-extrabold">{l.qty}</span>
                <Step label={`One more ${l.item.name}`} onClick={() => setQty(l.key, l.qty + 1)}>+</Step>
              </span>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

type Props = { delivery: boolean; collection: boolean; fromFee: number | null; openText: string; canOrder: boolean };

function Slip({ delivery, collection, fromFee, openText, canOrder }: Props) {
  const { subtotalCents, mode, lines } = useCart();
  return (
    <div className="slip narrow">
      <div className="flex flex-col gap-4 px-6 pt-6 pb-3">
        <div className="flex items-baseline justify-between gap-3"><h2 className="title text-2xl">Your docket</h2></div>
        <ModePicker delivery={delivery} collection={collection} />
        <p className="text-muted">{openText}</p>
      </div>
      <div className="mx-6 border-t-2 border-dashed border-muted/60" />
      <div className="min-h-32 px-6 py-1"><DocketLines /></div>
      <div className="tab-nums flex flex-col gap-2 px-6 pt-3 pb-6 text-lg">
        {mode === 'DELIVERY' && fromFee !== null && <div className="flex justify-between"><span>Delivery</span><span>from {rand(fromFee)}</span></div>}
        <div className="flex items-baseline justify-between border-t border-ink pt-3" aria-live="polite"><span className="text-lg font-semibold">Meals</span><span key={subtotalCents} className="tick title text-3xl">{rand(subtotalCents)}</span></div>
        {lines.length && canOrder && !lines.some((l) => l.problem) ? <Link href="/checkout" className="btn btn-main mt-2 min-h-14 text-lg">Go to checkout</Link> : <button type="button" disabled className="btn btn-main mt-2 min-h-14 text-lg">{canOrder ? 'Go to checkout' : 'Orders are paused'}</button>}
      </div>
    </div>
  );
}

export function SideDocket(p: Props) {
  return (
    <aside aria-label="Your order" className="sticky top-[var(--head)] hidden max-h-[calc(100dvh-var(--head))] w-[372px] shrink-0 overflow-y-auto px-5 pt-8 pb-10 lg:block">
      <div className="rail -mx-2" />
      <Slip {...p} />
      <div className="torn" aria-hidden />
    </aside>
  );
}

/** Phones get a bar at the bottom that opens the same docket. */
export function PhoneDocket(p: Props) {
  const { count, subtotalCents } = useCart();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open) d?.showModal(); else d?.close(); }, [open]);
  return (
    <div className="lg:hidden">
      <AnimatePresence>
        {count > 0 && (
          <motion.div initial={{ y: 90 }} animate={{ y: 0 }} exit={{ y: 90 }} transition={{ duration: 0.3, ease: [0.22, 0.8, 0.2, 1] }} className="fixed inset-x-0 bottom-0 z-30 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={() => setOpen(true)} className="tab-nums btn btn-main min-h-14 w-full justify-between text-lg shadow-[0_10px_30px_-8px_rgb(0_0_0/0.6)]"><span>See your docket, {count} {count === 1 ? 'meal' : 'meals'}</span><span>{rand(subtotalCents)}</span></button>
          </motion.div>
        )}
      </AnimatePresence>
      <dialog ref={ref} onClose={() => setOpen(false)} aria-label="Your order" onClick={(e) => e.target === ref.current && setOpen(false)} className="sheet m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto bg-transparent backdrop:bg-black/60">
        <div className="slip px-6 pt-3 text-right"><button type="button" onClick={() => setOpen(false)} className="min-h-11 font-semibold underline underline-offset-4">Back to the menu</button></div>
        <Slip {...p} />
      </dialog>
    </div>
  );
}
