'use client';
import { useState, useTransition } from 'react';
import { ActionForm } from '@/components/admin';
import { rand } from '@/lib/format';
import { addKitchen, copyMenu, enterKitchen } from '../../kitchen-actions';

export type KitchenCard = { id: string; name: string; host: string; state: string; paused: boolean; unpaid: boolean; orders: number; cents: number; till: number; waiting: number; low: number; meals: number; here: boolean };

function Copy({ k }: { k: KitchenCard }) {
  const [busy, start] = useTransition();
  const [say, setSay] = useState('');
  // The button goes once the kitchen has a menu; the message stays so it can be read.
  return <>{k.meals === 0 && <button disabled={busy} onClick={() => start(async () => { const r = await copyMenu(k.id); setSay(r.error ?? r.ok ?? ''); })} className="min-h-11 font-bold underline">Copy this menu to {k.name}</button>}{say && <p role="status" className="font-bold">{say}</p>}</>;
}

export function KitchensView({ kitchens, base }: { kitchens: KitchenCard[]; base: string }) {
  const total = kitchens.reduce((t, k) => t + k.cents, 0);
  const n = (x: number) => `${x} ${x === 1 ? 'order' : 'orders'}`;
  const top = Math.max(1, ...kitchens.map((k) => k.cents));
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <div><h1 className="text-lg font-semibold">All your kitchens, today</h1><p className="title tab-nums text-7xl tracking-[-0.045em]">{rand(Math.round(total / 100) * 100)}</p><p className="pt-2 text-lg">{n(kitchens.reduce((t, k) => t + k.orders, 0))}, {kitchens.reduce((t, k) => t + k.waiting, 0)} waiting or cooking now</p></div>
      <ul className="card card-list">{kitchens.map((k) => (
        <li key={k.id} className="grid items-center gap-x-6 gap-y-3 border-b border-line p-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_270px]">
          <div><h2 className="text-2xl font-extrabold">{k.name}</h2><p className="text-muted">{k.state === 'PENDING' ? 'The Takeaway Pro team is checking this kitchen' : k.state === 'SUSPENDED' ? 'Switched off by the Takeaway Pro team' : k.unpaid ? 'Paused, because its plan is not paid' : k.paused ? 'Orders are paused' : 'Taking orders'}</p></div>
          <div className="tab-nums"><div aria-hidden className="h-3 overflow-hidden rounded-full bg-soft"><div className="grow-x h-full rounded-full bg-action" style={{ width: `${(k.cents / top) * 100}%` }} /></div><p className="pt-2"><strong className="text-lg">{rand(Math.round(k.cents / 100) * 100)}</strong> from {n(k.orders)}, {k.till} at the till. {k.waiting} waiting.{k.low > 0 && <strong className="text-alert"> {k.low} low on stock.</strong>}</p></div>
          <div className="flex flex-col items-start md:items-end">{k.here ? <span className="font-bold">You are here</span> : <><form action={enterKitchen.bind(null, k.id)}><button className="btn btn-main">Open {k.name}</button></form><Copy k={k} /></>}</div>
        </li>
      ))}</ul>
      <section className="flex max-w-xl flex-col gap-4 card p-6"><h2 className="text-2xl font-extrabold">Add another kitchen</h2><p>It gets its own menu, people, stock and web address. You keep one sign-in for all of them.</p>
        <ActionForm action={addKitchen} button="Add kitchen" reset><label className="label">Kitchen name<input name="name" required maxLength={60} className="field" /></label><label className="label">Web address, before .{base}<input name="slug" maxLength={40} placeholder="Leave empty and we make one" className="field" /></label><label className="label">Street address or area<input name="address" maxLength={160} className="field" /></label></ActionForm></section>
    </div>
  );
}
