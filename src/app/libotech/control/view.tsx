'use client';
import { useState, useTransition } from 'react';
import { rand } from '@/lib/format';
import { plans } from '@/lib/plans';
import { setKitchen } from '../actions';

export type KitchenLine = { id: string; name: string; kind: string; plan: string; state: 'PENDING' | 'ACTIVE' | 'SUSPENDED'; site: string; address: string; phone: string; email: string; owner: string; trial: number | null; joined: string; last: string; orders: number; cents: number; meals: number; people: number };
const whole = (c: number) => rand(Math.round(c / 100) * 100);
const trial = (n: number | null) => (n === null ? '' : n > 0 ? `Free trial, ${n} ${n === 1 ? 'day' : 'days'} left` : 'Free trial ended');

function Kitchen({ k }: { k: KitchenLine }) {
  const [busy, start] = useTransition();
  const [say, setSay] = useState<{ ok?: string; error?: string }>({});
  const [sure, setSure] = useState(false);
  const run = (state: 'ACTIVE' | 'SUSPENDED' | null, plan: string | null = null) => start(async () => { setSay(await setKitchen(k.id, state, plan)); setSure(false); });
  const fresh = k.state === 'PENDING';
  return (
    <li className={`grid gap-x-8 gap-y-4 border-b border-line p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1fr)] ${fresh ? 'bg-[#fce58a]' : ''}`}>
      <div className="min-w-0"><h3 className="text-2xl font-extrabold">{k.name}</h3><p>{[k.kind, k.address].filter(Boolean).join(', ')}</p><p><a href={k.site} className="font-semibold break-all underline">{k.site.replace(/^https?:\/\//, '')}</a></p></div>
      <div className="min-w-0"><p className="font-bold">{k.owner}</p><p><a href={`tel:${k.phone.replace(/\s/g, '')}`} className="underline">{k.phone}</a></p><p className="break-words">{k.email}</p><p className="pt-1">{fresh ? `Applied ${k.joined}` : <span className="tab-nums"><strong>{whole(k.cents)}</strong> from {k.orders} orders in 30 days</span>}</p><p>{k.meals} {k.meals === 1 ? 'meal' : 'meals'}, {k.people} {k.people === 1 ? 'person' : 'people'}{k.last && `. Last order ${k.last}`}</p></div>
      <div className="flex flex-col items-start gap-3">
        <p className={`font-extrabold ${k.state === 'SUSPENDED' ? 'text-alert' : ''}`}>{fresh ? 'Waiting for you' : k.state === 'SUSPENDED' ? 'Switched off' : trial(k.trial) || 'On'}</p>
        <label className="flex items-center gap-2 font-semibold">Plan<select disabled={busy} value={k.plan} onChange={(e) => run(null, e.target.value)} className="field w-auto py-1.5">{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        {k.state !== 'ACTIVE' ? <button disabled={busy} onClick={() => run('ACTIVE')} className="btn btn-main" aria-label={`${fresh ? 'Approve' : 'Switch on'} ${k.name}`}>{fresh ? 'Approve and start the trial' : 'Switch back on'}</button>
          : sure ? <div className="flex flex-col gap-2"><p className="font-bold">Stop {k.name} taking orders?</p><div className="flex gap-2"><button disabled={busy} onClick={() => run('SUSPENDED')} className="btn bg-alert text-white">Yes, switch off</button><button onClick={() => setSure(false)} className="btn btn-line">Keep it on</button></div></div>
          : <button onClick={() => setSure(true)} aria-label={`Switch off ${k.name}`} className="min-h-11 font-bold underline">Switch off</button>}
        {(say.error ?? say.ok) && <p role="status" className={`font-bold ${say.error ? 'text-alert' : ''}`}>{say.error ?? say.ok}</p>}
      </div>
    </li>
  );
}

export function ControlView({ kitchens }: { kitchens: KitchenLine[] }) {
  const [q, setQ] = useState('');
  const hit = kitchens.filter((k) => `${k.name} ${k.owner} ${k.email} ${k.phone} ${k.address}`.toLowerCase().includes(q.trim().toLowerCase()));
  const waiting = hit.filter((k) => k.state === 'PENDING'), rest = hit.filter((k) => k.state !== 'PENDING').sort((a, b) => b.cents - a.cents);
  const live = kitchens.filter((k) => k.state === 'ACTIVE');
  const trials = live.filter((k) => k.trial !== null && k.trial > 0).length;
  return (
    <main className="min-h-dvh bg-soft"><div className="mx-auto flex max-w-[1320px] flex-col gap-9 px-5 pt-32 pb-12 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <div><h1 className="shout text-[clamp(34px,4.2vw,56px)]">{live.length} {live.length === 1 ? 'kitchen' : 'kitchens'} switched on</h1><p className="tab-nums pt-3 text-xl">{whole(live.reduce((t, k) => t + k.cents, 0))} sold through them in 30 days, from {live.reduce((t, k) => t + k.orders, 0)} orders. {trials ? `${trials} on a free trial.` : 'None on a free trial.'}</p></div>
        <label className="label w-full sm:w-80">Find a kitchen or owner<input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="field" /></label>
      </div>
      {waiting.length > 0 && <section><h2 className="title pb-3 text-3xl">Waiting for you</h2><p className="pb-3 text-lg">Call the owner before you approve. Approving switches ordering on and starts their free days.</p><ul className="overflow-hidden rounded-3xl">{waiting.map((k) => <Kitchen key={k.id} k={k} />)}</ul></section>}
      <section><h2 className="title pb-3 text-3xl">Your kitchens</h2>{rest.length ? <ul className="overflow-hidden rounded-3xl bg-surface">{rest.map((k) => <Kitchen key={k.id} k={k} />)}</ul> : <p className="text-lg">{q ? `Nothing matches "${q}".` : 'Approved kitchens show here.'}</p>}</section>
    </div></main>
  );
}
