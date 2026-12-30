'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Live } from '@/components/live';
import { decline, moveOrder, retryRefund } from '../actions';
import type { OrderStatus } from '@/generated/prisma/enums';

export type BoardOrder = { id: string; number: string; status: OrderStatus; type: 'DELIVERY' | 'COLLECTION'; till: boolean; table: string; how: string; name: string; phone: string; address: string; notes: string; total: string; /** Pays on site and has not paid yet. */ owes?: boolean; due: string; paid: string; waited: number; lines: { id: string; text: string; extra: string; photo?: string | null }[] };

const cols: [OrderStatus, string, string][] = [['RECEIVED', 'New', 'New orders print here.'], ['ACCEPTED', 'Cooking', 'Accepted orders land here.'], ['READY', 'Ready', 'Finished orders wait here.'], ['ON_THE_ROAD', 'On the road', 'Deliveries under way show here.']];
const cash = (o: BoardOrder) => o.how === 'in cash';
const paper = (o: BoardOrder) => (o.till ? 'bg-[#cdead7]' : o.type === 'DELIVERY' ? 'bg-[#fbd0d8]' : 'bg-[#fdeba6]');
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
  // The last step for an unpaid order: staff say how the money came in.
  const collect = o.owes && (o.status === 'ON_THE_ROAD' || (o.status === 'READY' && o.type === 'COLLECTION'));
  const run = (fn: () => Promise<{ error?: string }>) => start(async () => { try { setError((await fn()).error ?? ''); } catch { setError('Not saved. Check the internet and tap again.'); } });
  return (
    <article className={`flex flex-col gap-2.5 rounded-[22px] p-4.5 ${paper(o)}`}>
      <div className="flex items-baseline justify-between gap-2"><h3 className="title tab-nums text-3xl">{o.number}</h3>{!o.due && <span className={`tab-nums rounded-full px-2.5 py-0.5 font-bold ${o.waited >= 20 && o.status !== 'ON_THE_ROAD' ? 'bg-alert text-white' : 'bg-white/60'}`}>{o.waited < 1 ? 'just now' : `${o.waited} min`}</span>}</div>
      <p className="font-semibold">{o.name}, {o.table || (o.till ? 'takeaway' : o.type === 'DELIVERY' ? 'delivery' : 'collection')}</p>
      {o.due && <p className="self-start rounded-full bg-ink px-3 py-1 font-bold text-surface">For {o.due}</p>}
      {o.owes && <p className="self-start rounded-full bg-white px-3 py-1 font-bold">Not paid yet, {o.total}</p>}
      <ul className="flex flex-col gap-2.5 border-t border-ink/20 pt-3">{o.lines.map((l) => <li key={l.id} className="flex items-start gap-3">{l.photo && <img src={`/media/${l.photo}?w=480`} alt="" className="size-12 shrink-0 rounded-[12px] object-cover" />}<div className="min-w-0"><p className="text-lg leading-tight font-bold">{l.text}</p>{l.extra && <p className="leading-snug font-medium">{l.extra}</p>}</div></li>)}</ul>
      {o.notes && <p className="rounded-[14px] bg-white/65 p-3 font-semibold">{o.notes}</p>}
      <details><summary className="min-h-8 font-bold underline">Contact and total</summary>{o.address && <p>{o.address}</p>}{o.phone && <p><a className="underline" href={`tel:${o.phone}`}>{o.phone}</a></p>}<p>{o.owes ? `${o.total} to pay ${o.type === 'DELIVERY' ? 'at the door' : 'at the counter'}. Ordered at ${o.paid}` : `Paid ${o.total} ${o.how} at ${o.paid}`}</p></details>
      {error && <p role="alert" className="rounded-[14px] bg-surface p-3 font-bold text-alert">{error}</p>}
      {asking ? (
        <form onSubmit={(e) => { e.preventDefault(); run(() => decline(o.id, reason)); }} className="flex flex-col gap-2">
          <label className="label">Why decline {o.number}?<input autoFocus required maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} className="field" /></label>
          <button disabled={busy} className="btn bg-alert text-white">{o.owes ? 'Decline this order' : `Decline and refund ${o.total}`}</button>{cash(o) && <p className="font-bold">Give {o.total} back from the drawer.</p>}{o.how === 'by card' && <p className="font-bold">Refund {o.total} on the card machine as well.</p>}
          <button type="button" onClick={() => setAsking(false)} className="min-h-11 font-bold underline">Keep the order</button>
        </form>
      ) : (
        <>
          {collect ? <div className="flex flex-col gap-2"><p className="font-bold">Take {o.total}, then choose:</p><div className="grid grid-cols-2 gap-2">{(['cash', 'card'] as const).map((by) => <button key={by} disabled={busy} onClick={() => run(() => moveOrder(o.id, o.status, by))} aria-label={`Paid by ${by}, ${o.number}`} className="btn min-h-13 bg-ink text-lg text-surface">Paid {by}</button>)}</div></div>
          : <button disabled={busy} onClick={() => run(() => moveOrder(o.id, o.status))} aria-label={`${verb(o)}, ${o.number}`} className="btn min-h-13 bg-ink text-lg text-surface">{verb(o)}</button>}
          {canDecline && (o.status !== 'ON_THE_ROAD' || o.owes) && <button type="button" onClick={() => setAsking(true)} aria-label={`Decline ${o.number}`} className="min-h-11 font-bold underline">Decline</button>}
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
          <span className="inline-flex items-center gap-2"><span className="size-4 rounded-full bg-[#f4a9b7]" />Delivery</span><span className="inline-flex items-center gap-2"><span className="size-4 rounded-full bg-[#f3d357]" />Collection</span><span className="inline-flex items-center gap-2"><span className="size-4 rounded-full bg-[#97d1ab]" />Counter</span>
          <button aria-pressed={sound} onClick={async () => { if (!sound) { audio.current ??= new AudioContext(); await audio.current.resume(); chime(audio.current); } setSound(!sound); }} className={`btn min-h-11 ${sound ? 'btn-line' : 'btn-main'}`}>{sound ? 'Sound is on' : 'Turn on order sound'}</button>
        </div>
      </div>
      {refunds.map((o) => <div key={o.id} role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border-2 border-alert bg-surface p-4 font-bold"><span>Order {o.number} was declined, but {o.total} is not refunded yet. {note}</span>{canDecline && <button disabled={busy} onClick={() => start(async () => setNote((await retryRefund(o.id)).error ?? ''))} className="btn bg-alert text-white">Retry refund</button>}</div>)}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] items-start gap-5">
        {lanes.map(([s, name, empty]) => {
          const list = active.filter((o) => o.status === s);
          return (
            <section key={s} aria-label={name} className="rounded-[28px] bg-lane p-2.5">
              <div className="flex items-center justify-between px-3 pt-1.5 pb-3 text-lg font-bold"><h2>{name}</h2><span key={list.length} className="tick tab-nums grid h-7 min-w-7 place-items-center rounded-full bg-surface px-2 text-base">{list.length}</span></div>
              <div className="flex flex-col gap-2.5">
                {!list.length && <p className="px-3 pb-5 text-muted">{empty}</p>}
                <AnimatePresence initial={false}>{list.map((o) => <motion.div key={o.id} layout initial={{ clipPath: 'inset(0 0 100% 0 round 22px)' }} animate={{ clipPath: 'inset(0 0 0% 0 round 22px)' }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.32, ease: [0.22, 0.8, 0.2, 1] }}><Slip o={o} canDecline={canDecline} /></motion.div>)}</AnimatePresence>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
