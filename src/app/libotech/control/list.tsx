'use client';
import Link from 'next/link';
import { useState } from 'react';
import { count, type KitchenLine } from './lines';
import { Row } from './parts';

const kinds: [string, string, (k: KitchenLine) => boolean][] = [
  ['all', 'All', () => true], ['waiting', 'Waiting', (k) => k.state === 'PENDING'], ['on', 'On', (k) => k.state === 'ACTIVE'],
  ['trial', 'On trial', (k) => k.state === 'ACTIVE' && k.trial !== null && k.trial > 0], ['unpaid', 'Not paid', (k) => k.stage === 'late' || k.stage === 'stopped'], ['off', 'Switched off', (k) => k.state === 'SUSPENDED'],
];
export function KitchenList({ kitchens }: { kitchens: KitchenLine[] }) {
  const [q, setQ] = useState(''), [show, setShow] = useState('all'), [by, setBy] = useState('sales');
  const want = kinds.find(([id]) => id === show)![2], words = q.trim().toLowerCase();
  const hit = kitchens.filter((k) => want(k) && `${k.name} ${k.owner} ${k.email} ${k.phone} ${k.address} ${k.site}`.toLowerCase().includes(words));
  // The list arrives newest first, so that order needs no sorting.
  const rows = by === 'sales' ? [...hit].sort((a, b) => b.cents - a.cents) : by === 'name' ? [...hit].sort((a, b) => a.name.localeCompare(b.name)) : hit;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="title text-4xl">Kitchens</h1><Link href="/control/new" className="btn btn-main">Add a kitchen</Link></div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]"><label className="label">Find a kitchen or owner<input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="field" /></label><label className="label">Order by<select value={by} onChange={(e) => setBy(e.target.value)} className="field"><option value="sales">Most sold</option><option value="new">Newest</option><option value="name">Name</option></select></label></div>
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label="Which kitchens"><div className="seg">{kinds.map(([id, name, f]) => <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)} className="shrink-0 whitespace-nowrap">{name} <span className="tab-nums pl-1.5 opacity-75">{kitchens.filter(f).length}</span></button>)}</div></div>
      {rows.length ? <ul className="card card-list">{rows.map((k) => <Row key={k.id} k={k} />)}</ul> : <p className="card p-6 text-lg">{q ? `Nothing matches "${q}".` : 'No kitchens here.'}</p>}
      <p role="status" className="sr-only">{count(rows.length, 'kitchen')} shown</p>
    </div>
  );
}
