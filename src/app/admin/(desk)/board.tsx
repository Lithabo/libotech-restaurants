'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Live } from '@/components/live';
import { decline, moveOrder, retryRefund } from '../actions';
import type { OrderStatus } from '@/generated/prisma/enums';

export type BoardOrder = { id: string; number: string; status: OrderStatus; type: 'DELIVERY' | 'COLLECTION'; till: boolean; table: string; how: string; name: string; phone: string; address: string; notes: string; total: string; due: string; paid: string; waited: number; lines: { id: string; text: string; extra: string }[] };

const cols: [OrderStatus, string, string][] = [['RECEIVED', 'New', 'New orders print here.'], ['ACCEPTED', 'Cooking', 'Accepted orders land here.'], ['READY', 'Ready', 'Finished orders wait here.'], ['ON_THE_ROAD', 'On the road', 'Deliveries under way show here.']];
const cash = (o: BoardOrder) => o.how === 'in cash';
const paper = (o: BoardOrder) => (o.till ? 'bg-[#bfe3cb]' : o.type === 'DELIVERY' ? 'bg-[#f7b9c4]' : 'bg-[#fce58a]');
const verb = (o: BoardOrder) => ({ RECEIVED: 'Accept order', ACCEPTED: 'Mark ready', READY: o.type === 'DELIVERY' ? 'Send with driver' : 'Hand over', ON_THE_ROAD: 'Mark delivered' })[o.status as 'RECEIVED'];

function chime(ctx: AudioContext) {
  [880, 1175].forEach((f, i) => {
    const o = ctx.createOscillator(); const g = ctx.createGain(); const at = ctx.currentTime + i * 0.18;
    o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.4, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
    o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + 0.55);
  });
}

function Slip({ o, canDecline }: { o: BoardOrder; canDecline: boolean }) {
  const [busy, start] = useTransition();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const run = (fn: () => Promise<{ error?: string }>) => start(async () => { try { setError((await fn()).error ?? ''); } catch { setError('Not saved. Check the internet and tap again.'); } });
  return (
    <article className={`narrow flex flex-col gap-2.5 p-4 shadow-[0_12px_18px_-12px_rgb(21_33_29/0.5)] ${paper(o)}`}>
      <div className="flex items-baseline justify-between gap-2"><h3 className="title tight text-4xl">{o.number}</h3><span className="text-lg font-extrabold">{o.due ? '' : o.waited < 1 ? 'just now' : `${o.waited} min`}</span></div>
      <p className="font-semibold">{o.name}, {o.table || (o.till ? 'takeaway' : o.type === 'DELIVERY' ? 'delivery' : 'collection')}</p>
      {o.due && <p className="self-start bg-ink px-2 py-1 font-extrabold text-surface">For {o.due}</p>}
      <ul className="flex flex-col gap-1.5 border-t-2 border-dashed border-ink/45 pt-2.5">{o.lines.map((l) => <li key={l.id}><p className="text-xl leading-tight font-extrabold">{l.text}</p>{l.extra && <p className="leading-snug font-medium">{l.extra}</p>}</li>)}</ul>
      {o.notes && <p className="border-2 border-ink p-2 font-bold">{o.notes}</p>}
      <details><summary className="min-h-8 font-bold underline">Contact and total</summary>{o.address && <p>{o.address}</p>}{o.phone && <p><a className="underline" href={`tel:${o.phone}`}>{o.phone}</a></p>}<p>Paid {o.total} {o.how} at {o.paid}</p></details>
      {error && <p role="alert" className="bg-surface p-2 font-bold text-alert">{error}</p>}
      {asking ? (
        <form onSubmit={(e) => { e.preventDefault(); run(() => decline(o.id, reason)); }} className="flex flex-col gap-2">
          <label className="label">Why decline {o.number}?<input autoFocus required maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} className="field" /></label>
          <button disabled={busy} className="btn bg-alert text-white">Decline and refund {o.total}</button>{cash(o) && <p className="font-bold">Give {o.total} back from the drawer.</p>}{o.how === 'by card' && <p className="font-bold">Refund {o.total} on the card machine as well.</p>}
          <button type="button" onClick={() => setAsking(false)} className="min-h-11 font-bold underline">Keep the order</button>
        </form>
      ) : (
        <>
          <button disabled={busy} onClick={() => run(() => moveOrder(o.id, o.status))} aria-label={`${verb(o)}, ${o.number}`} className="btn min-h-13 bg-ink text-lg text-surface">{verb(o)}</button>
          {canDecline && o.status !== 'ON_THE_ROAD' && <button type="button" onClick={() => setAsking(true)} aria-label={`Decline ${o.number}`} className="min-h-11 font-bold underline">Decline</button>}
        </>
      )}
    </article>
  );
}

export function Board({ orders, canDecline, driver }: { orders: BoardOrder[]; canDecline: boolean; driver?: boolean }) {
  const lanes = driver ? cols.slice(2) : cols;
  const active = orders.filter((o) => o.status !== 'DECLINED');
  const refunds = orders.filter((o) => o.status === 'DECLINED');
  const waiting = active.some((o) => o.status === 'RECEIVED');
  const audio = useRef<AudioContext | null>(null);
  const [sound, setSound] = useState(false);
  const [busy, start] = useTransition();
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!sound || !waiting) return;
    chime(audio.current!);
    const t = setInterval(() => chime(audio.current!), 6000);
    return () => clearInterval(t);
  }, [sound, waiting]);
  return (
    <div className="flex flex-col gap-5">
      <Live url="/api/live" offlineText="This screen is offline. New orders are not showing. Check the internet." />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="title text-4xl" aria-live="polite">{active.length === 1 ? '1 order' : `${active.length} orders`} {driver ? 'to deliver' : 'on the pass'}</h1>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-semibold">
          <span className="inline-flex items-center gap-2"><span className="size-5 bg-[#f7b9c4]" />Delivery</span><span className="inline-flex items-center gap-2"><span className="size-5 bg-[#fce58a]" />Collection</span><span className="inline-flex items-center gap-2"><span className="size-5 bg-[#bfe3cb]" />Counter</span>
          <button aria-pressed={sound} onClick={async () => { if (!sound) { audio.current ??= new AudioContext(); await audio.current.resume(); chime(audio.current); } setSound(!sound); }} className={`btn min-h-11 ${sound ? 'btn-line' : 'btn-main'}`}>{sound ? 'Sound is on' : 'Turn on order sound'}</button>
        </div>
      </div>
      {refunds.map((o) => <div key={o.id} role="alert" className="flex flex-wrap items-center justify-between gap-3 border-2 border-alert bg-surface p-4 font-bold"><span>Order {o.number} was declined, but {o.total} is not refunded yet. {note}</span>{canDecline && <button disabled={busy} onClick={() => start(async () => setNote((await retryRefund(o.id)).error ?? ''))} className="btn bg-alert text-white">Retry refund</button>}</div>)}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,270px),1fr))] items-start gap-5">
        {lanes.map(([s, name, empty]) => {
          const list = active.filter((o) => o.status === s);
          return (
            <section key={s} aria-label={name}>
              <div className="flex justify-between border-b-6 border-railedge bg-rail px-4 py-2.5 text-lg font-extrabold"><h2>{name}</h2><span key={list.length} className="tick">{list.length}</span></div>
              <div className="flex flex-col gap-3.5 px-2.5">
                {!list.length && <p className="px-2 py-5">{empty}</p>}
                <AnimatePresence initial={false}>{list.map((o) => <motion.div key={o.id} layout initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 -20px -30px -20px)' }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.32, ease: [0.22, 0.8, 0.2, 1] }}><Slip o={o} canDecline={canDecline} /></motion.div>)}</AnimatePresence>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
