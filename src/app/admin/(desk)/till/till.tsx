'use client';
import { useMemo, useRef, useState, useTransition } from 'react';
import { MealSheet } from '@/components/item-sheet';
import type { Menu, MenuMeal } from '@/lib/menu';
import { orderNo, parseRand, rand } from '@/lib/format';
import { MAX_QTY, priceLine } from '@/lib/pricing';
import { cashUp, enterPin, lockTill, sell, type CashUp } from '../../till-actions';

type Person = { id: string; name: string; role: string };
type Line = { key: string; itemId: string; optionIds: string[]; qty: number; note: string };
const newKey = () => crypto.randomUUID();
const pad = 'press grid min-h-16 place-items-center rounded-ui bg-surface text-2xl font-extrabold hover:bg-soft';

/** Who is at the till? Pick a name, type four digits, and count the drawer if the day is just starting. */
export function PinPad({ people }: { people: Person[] }) {
  const [who, setWho] = useState<Person | null>(people.length === 1 ? people[0]! : null);
  const [pin, setPin] = useState('');
  const [ask, setAsk] = useState(false);
  const [float, setFloat] = useState('');
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const go = (code: string, cents?: number) => start(async () => {
    try {
      const r = await enterPin(who!.id, code, cents);
      if (r.needsFloat) { setAsk(true); setError(''); return; }
      if (r.error) { setError(r.error); if (cents === undefined) setPin(''); }
    } catch { setError('No connection. Check the internet and try again.'); setPin(''); }
  });
  const press = (d: string) => { if (busy || pin.length > 3) return; const next = pin + d; setPin(next); setError(''); if (next.length === 4) go(next); };
  const back = () => { setWho(null); setPin(''); setAsk(false); setError(''); };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 py-4">
      <h1 className="title text-4xl">{ask ? `Morning count, ${who!.name}` : who ? `Hello ${who.name}` : 'Who is at the till?'}</h1>
      {!who ? (
        <ul className="flex flex-col gap-2.5">{people.map((p) => <li key={p.id}><button onClick={() => setWho(p)} className="press flex min-h-17 w-full items-center justify-between rounded-ui bg-surface px-5 text-left hover:bg-soft"><span className="text-xl font-extrabold">{p.name}</span><span className="text-muted">{p.role.toLowerCase()}</span></button></li>)}</ul>
      ) : ask ? (
        <form className="flex flex-col gap-4 bg-surface p-6" onSubmit={(e) => { e.preventDefault(); const c = parseRand(float); if (c === null) setError('Enter an amount like 500.'); else go(pin, c); }}>
          <p className="text-lg">Count the cash in the drawer before the first sale.</p>
          <label className="label">Cash in the drawer, in rand<input autoFocus inputMode="decimal" value={float} onChange={(e) => setFloat(e.target.value)} className="field text-2xl font-extrabold" /></label>
          <button disabled={busy} className="btn btn-main min-h-14 text-lg">Open the till</button>
        </form>
      ) : (
        <div onKeyDown={(e) => { if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') setPin(pin.slice(0, -1)); }}>
          <p className="pb-3 text-lg" id="pin-label">Enter your PIN</p>
          <div role="status" aria-label={`${pin.length} of 4 digits entered`} className="mb-5 flex gap-3">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-3 flex-1 rounded-full ${i < pin.length ? 'bg-ink' : 'bg-line'}`} />)}</div>
          <div role="group" aria-labelledby="pin-label" className="grid grid-cols-3 gap-2.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} type="button" autoFocus={n === 1} disabled={busy} onClick={() => press(String(n))} className={pad}>{n}</button>)}
            {people.length > 1 ? <button type="button" onClick={back} className="min-h-16 font-bold underline">Not {who.name}</button> : <span />}
            <button type="button" disabled={busy} onClick={() => press('0')} className={pad}>0</button>
            <button type="button" disabled={!pin} onClick={() => setPin(pin.slice(0, -1))} className="min-h-16 font-bold underline">Undo</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="bg-surface p-4 font-bold text-alert">{error}</p>}
      {ask && <button onClick={back} className="self-start font-bold underline">Start again</button>}
    </div>
  );
}

const notes = (total: number) => [...new Set([total, ...[1000, 2000, 5000, 10000, 20000].map((n) => Math.ceil(total / n) * n)])].sort((a, b) => a - b).slice(0, 5);

export function Till({ menu, cashier, tables = 12 }: { menu: Menu; cashier: string; tables?: number }) {
  const [cat, setCat] = useState('all');
  const [lines, setLines] = useState<Line[]>([]);
  const [open, setOpen] = useState<MenuMeal | null>(null);
  const [eatIn, setEatIn] = useState(false);
  const [table, setTable] = useState('');
  const [name, setName] = useState('');
  const [step, setStep] = useState<'order' | 'cash' | 'card'>('order');
  const [given, setGiven] = useState('');
  const [done, setDone] = useState<{ number: number; totalCents: number; changeCents: number; cash: boolean } | null>(null);
  const [error, setError] = useState('');
  const [closing, setClosing] = useState(false);
  const [busy, start] = useTransition();
  const key = useRef('');
  const items = useMemo(() => new Map(menu.flatMap((c) => c.items).map((i) => [i.id, i])), [menu]);

  const add = (l: Omit<Line, 'key'>) => {
    const k = [l.itemId, ...[...l.optionIds].sort(), l.note.trim()].join('|');
    setDone(null); setError(''); setStep('order');
    setLines((ls) => (ls.some((x) => x.key === k) ? ls.map((x) => (x.key === k ? { ...x, qty: Math.min(MAX_QTY, x.qty + l.qty) } : x)) : [...ls, { ...l, key: k }]));
  };
  const tap = (m: MenuMeal) => (m.groups.length ? setOpen(m) : add({ itemId: m.id, optionIds: [], qty: 1, note: '' }));
  const priced = lines.flatMap((l) => {
    const item = items.get(l.itemId);
    if (!item) return [];
    try { const p = priceLine(item, l.optionIds, l.qty); return [{ ...l, item, cents: p.lineCents, detail: [...p.options.map((o) => o.name), l.note].filter(Boolean).join(', '), problem: '' }]; } catch (e) { return [{ ...l, item, cents: 0, detail: '', problem: (e as Error).message }]; }
  });
  const total = priced.reduce((t, l) => t + l.cents, 0);
  const count = priced.reduce((t, l) => t + l.qty, 0);
  const ready = count > 0 && !priced.some((l) => l.problem) && (!eatIn || table);
  const change = (q: number, k: string) => setLines((ls) => ls.flatMap((l) => (l.key !== k ? l : l.qty + q < 1 ? [] : { ...l, qty: Math.min(MAX_QTY, l.qty + q) })));
  const pay = (method: 'cash' | 'card', tenderedCents?: number) => start(async () => {
    key.current ||= newKey();
    try {
      const r = await sell({ key: key.current, lines: lines.map(({ key: _k, ...l }) => l), name, table: eatIn ? table : '', method, tenderedCents });
      if ('error' in r) { setError(r.error); return; }
      key.current = '';
      setDone({ ...r, cash: method === 'cash' }); setLines([]); setName(''); setTable(''); setGiven(''); setStep('order'); setError('');
    } catch { setError('No connection, so we cannot tell if this sale was saved. Tap the same button again. It will not be charged twice.'); }
  });
  const cents = parseRand(given);

  if (closing) return <CashUpForm cashier={cashier} onBack={() => setClosing(false)} />;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title text-4xl">Till</h1>
        <div className="flex flex-wrap items-center gap-3 font-semibold"><span>{cashier} is on the till</span><button disabled={count > 0} onClick={() => setClosing(true)} className="btn btn-line min-h-11">Cash up</button><button disabled={busy} onClick={() => start(async () => { await lockTill(); })} className="btn min-h-11 bg-ink text-surface">Lock</button></div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
        <section aria-label="Menu" className="flex flex-col gap-4">
          <div role="group" aria-label="Sections" className="flex gap-2 overflow-x-auto pb-1">{[{ id: 'all', name: 'All' }, ...menu].map((c) => <button key={c.id} aria-pressed={c.id === cat} onClick={() => setCat(c.id)} className={`btn shrink-0 ${c.id === cat ? 'bg-ink text-surface' : 'bg-surface'}`}>{c.name}</button>)}</div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {menu.filter((c) => cat === 'all' || c.id === cat).flatMap((c) => c.items).map((m) => (
              <li key={m.id}><button disabled={!m.available} onClick={() => tap(m)} className="press flex h-full w-full flex-col overflow-hidden rounded-ui bg-surface text-left disabled:opacity-60">
                {m.imageId ? <img src={`/media/${m.imageId}?w=480`} alt="" className="aspect-[5/3] w-full bg-photo object-cover" /> : <span className="aspect-[5/3] w-full bg-photo" />}
                <span className="flex flex-1 flex-col justify-between gap-1 p-3"><span className="text-lg leading-tight font-extrabold">{m.name}</span><span className="tab-nums font-semibold">{m.available ? rand(m.priceCents) : 'Sold out'}</span></span>
              </button></li>
            ))}
          </ul>
          {!menu.length && <p className="text-lg">Add meals under Menu first. They show here straight away.</p>}
        </section>

        <section id="order" aria-label="This order" className="scroll-mt-40 lg:sticky lg:top-24">
          <div className="rail -mx-1.5" />
          <div className="slip narrow flex flex-col gap-4 p-5">
            {done && !count ? (
              <div role="status" className="flex flex-col gap-1 bg-[#cfe8d6] p-4"><p className="title text-3xl">No. {orderNo(done.number)}</p><p className="text-lg font-semibold">Sent to the kitchen, {rand(done.totalCents)} paid</p>{done.cash && <p className="text-2xl font-extrabold">{done.changeCents ? `Give ${rand(done.changeCents)} change` : 'No change to give'}</p>}</div>
            ) : null}
            {step === 'order' ? (
              <>
                <div role="group" aria-label="Where will they eat?" className="grid grid-cols-2 border-2 border-ink">{[['Takeaway', false], ['Eat in', true]].map(([t, v]) => <button key={String(t)} aria-pressed={eatIn === v} onClick={() => setEatIn(v as boolean)} className={`min-h-11 font-bold ${eatIn === v ? 'bg-ink text-surface' : ''}`}>{t}</button>)}</div>
                {eatIn && <label className="label">Table<select value={table} onChange={(e) => setTable(e.target.value)} className="field"><option value="">Choose a table</option>{Array.from({ length: tables }, (_, i) => <option key={i} value={`Table ${i + 1}`}>Table {i + 1}</option>)}</select></label>}
                <label className="label">Name to call out<input value={name} maxLength={60} placeholder="Walk-in" onChange={(e) => setName(e.target.value)} className="field" /></label>
                {!count && <p className="py-4 text-lg text-muted">Tap a meal to start an order.</p>}
                <ul>{priced.map((l) => (
                  <li key={l.key} className="flex items-start gap-3 border-t border-line py-2.5">
                    <div className="min-w-0 flex-1"><p className="text-lg leading-tight font-extrabold">{l.item.name}</p>{l.detail && <p className="leading-snug">{l.detail}</p>}{l.problem && <p className="font-bold text-alert">{l.problem}</p>}
                      <div className="mt-1.5 inline-flex items-center rounded-ui bg-soft"><button aria-label={`One less ${l.item.name}`} onClick={() => change(-1, l.key)} className="size-11 text-xl font-bold">−</button><span className="min-w-6 text-center font-extrabold">{l.qty}</span><button aria-label={`One more ${l.item.name}`} onClick={() => change(1, l.key)} className="size-11 text-xl font-bold">+</button></div></div>
                    <span className="tab-nums text-lg font-bold">{rand(l.cents)}</span>
                  </li>
                ))}</ul>
                <div className="flex items-baseline justify-between border-t-2 border-dashed border-ink pt-3"><span className="text-lg font-bold">Total</span><span className="title tab-nums text-4xl">{rand(total)}</span></div>
                <div className="grid grid-cols-2 gap-3"><button disabled={!ready} onClick={() => setStep('cash')} className="btn btn-main min-h-15 text-xl">Cash</button><button disabled={!ready} onClick={() => setStep('card')} className="btn min-h-15 bg-ink text-xl text-surface">Card</button></div>
                {eatIn && !table && count > 0 && <p>Choose a table to take payment.</p>}
              </>
            ) : (
              <>
                <p className="flex items-baseline justify-between"><span className="text-lg font-bold">To pay</span><span className="title tab-nums text-5xl">{rand(total)}</span></p>
                {step === 'card' ? (
                  <><p className="text-lg">Enter {rand(total)} on your card machine. Tap below only when it says approved.</p><button disabled={busy} onClick={() => pay('card')} className="btn min-h-15 bg-ink text-xl text-surface">Card approved</button></>
                ) : (
                  <>
                    <p className="font-bold">Cash they gave you</p>
                    <div className="grid grid-cols-2 gap-2.5">{notes(total).map((n, i) => <button key={n} disabled={busy} onClick={() => pay('cash', n)} className="btn btn-line tab-nums min-h-14 text-lg">{i ? rand(n) : `Exact ${rand(n)}`}</button>)}</div>
                    <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (cents !== null) pay('cash', cents); }}><label className="label flex-1">Another amount<input inputMode="decimal" value={given} onChange={(e) => setGiven(e.target.value)} className="field" /></label><button disabled={busy || cents === null || cents < total} className="btn btn-main">Take cash</button></form>
                    {cents !== null && cents >= total && <p className="text-lg font-extrabold">Change: {rand(cents - total)}</p>}
                  </>
                )}
                <button disabled={busy} onClick={() => { setStep('order'); setError(''); }} className="min-h-11 self-start font-bold underline">Back to the order</button>
              </>
            )}
            {error && <p role="alert" className="font-bold text-alert">{error}</p>}
          </div>
          <div className="torn" aria-hidden />
        </section>
      </div>
      {count > 0 && <a href="#order" className="btn btn-main tab-nums sticky bottom-3 z-10 min-h-14 text-lg shadow-lg lg:hidden">{count} on the order, {rand(total)}</a>}
      {open && <MealSheet key={open.id} item={open} plain onAdd={add} onClose={() => setOpen(null)} />}
    </div>
  );
}

function CashUpForm({ cashier, onBack }: { cashier: string; onBack: () => void }) {
  const [counted, setCounted] = useState('');
  const [d, setD] = useState<Exclude<CashUp, { error: string }> | null>(null);
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const row = 'flex justify-between gap-4 border-t border-line py-2.5 text-lg';
  if (d) return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <h1 className="title text-4xl">{d.differenceCents ? `The drawer is ${rand(Math.abs(d.differenceCents))} ${d.differenceCents < 0 ? 'short' : 'over'}` : 'The drawer balances'}</h1>
      <dl className="tab-nums bg-surface p-6">{([['Sales', String(d.sales)], ['Card sales', rand(d.cardCents)], ['Float at the start', rand(d.floatCents)], ['Cash sales', rand(d.cashCents)], ['Should be in the drawer', rand(d.expectedCents)], ['You counted', rand(d.countedCents)]] as const).map(([k, v]) => <div key={k} className={row}><dt>{k}</dt><dd className="font-extrabold">{v}</dd></div>)}</dl>
      <p>The owner can see this cash-up under Sales. Thank you, {cashier}.</p>
      <a href="/admin/till" className="btn btn-main self-start">Finish</a>
    </div>
  );
  return (
    <form className="mx-auto flex max-w-md flex-col gap-5" onSubmit={(e) => { e.preventDefault(); const c = parseRand(counted); if (c === null) { setError('Enter an amount like 1250.50.'); return; } start(async () => { const r = await cashUp(c); if ('error' in r) setError(r.error); else setD(r); }); }}>
      <h1 className="title text-4xl">Cash up, {cashier}</h1>
      <div className="flex flex-col gap-4 bg-surface p-6"><p className="text-lg">Count all the cash in the drawer, with the float. We compare it with the sales after you enter it.</p><label className="label">Cash counted, in rand<input autoFocus required inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} className="field text-2xl font-extrabold" /></label>{error && <p role="alert" className="font-bold text-alert">{error}</p>}<button disabled={busy} className="btn btn-main min-h-14 text-lg">Close the till</button></div>
      <button type="button" onClick={onBack} className="min-h-11 self-start font-bold underline">Back to the till</button>
    </form>
  );
}
