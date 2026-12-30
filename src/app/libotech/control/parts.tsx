'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { recordPayment, setKitchen } from '../actions';
import type { Login } from './kitchen-actions';
import { count, status, whatsapp, whole, type InvoiceLine, type KitchenLine } from './lines';
import { planName } from '@/lib/plans';

export function Pill({ k }: { k: KitchenLine }) {
  const look = k.state === 'PENDING' ? 'bg-[#fcd95b]' : k.state === 'SUSPENDED' || k.stage === 'stopped' ? 'bg-[#f9d3cb] text-[#8a1c07]' : ['soon', 'today', 'late'].includes(k.stage) ? 'bg-[#fbe3a3]' : 'bg-[#cfe8d6] text-[#0e4b3a]';
  return <span className={`inline-flex min-h-8 items-center rounded-full px-3.5 text-[15px] font-semibold ${look}`}>{status(k)}</span>;
}

/** Switching off asks once more, because the kitchen stops taking orders straight away. */
export function Power({ k }: { k: KitchenLine }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState('');
  const [sure, setSure] = useState(false);
  const run = (state: 'ACTIVE' | 'SUSPENDED') => start(async () => { const r = await setKitchen(k.id, state, null); setError(r.error ?? ''); setSure(false); });
  return (
    <div className="flex flex-col items-start gap-2">
      {k.state !== 'ACTIVE' ? <button disabled={busy} onClick={() => run('ACTIVE')} className="btn btn-main" aria-label={`Switch on ${k.name}`}>{k.state === 'PENDING' ? 'Switch on and start the trial' : 'Switch back on'}</button>
        : sure ? <><p className="font-semibold">Stop {k.name} taking orders?</p><div className="flex flex-wrap gap-2"><button disabled={busy} onClick={() => run('SUSPENDED')} className="btn bg-alert text-white">Yes, switch off</button><button onClick={() => setSure(false)} className="btn btn-line">Keep it on</button></div></>
        : <button onClick={() => setSure(true)} aria-label={`Switch off ${k.name}`} className="btn btn-line">Switch off</button>}
      {error && <p role="alert" className="font-bold text-alert">{error}</p>}
    </div>
  );
}

/** For money that arrived by bank transfer. The key is made once for each question, so a double tap adds one month. */
export function Paid({ k, invoices, together }: { k: KitchenLine; invoices: InvoiceLine[]; together: string }) {
  const open = invoices.find((i) => i.open);
  const [busy, start] = useTransition();
  const [key, setKey] = useState('');
  const [say, setSay] = useState<{ ok?: string; error?: string }>({});
  const where = k.stage === 'stopped' ? `Paused since ${k.stops}. Payment was due on ${k.due}.` : k.stage === 'late' ? `Payment was due on ${k.due}. It pauses by itself on ${k.stops}.` : k.due ? `${k.trial === null ? 'Paid' : 'Free'} until ${k.due}. Without a payment it pauses on ${k.stops}.` : 'This kitchen has no payment date, so it never pauses by itself.';
  return (
    <section className="card flex flex-col items-start gap-3 p-6"><h2 className="text-2xl font-extrabold">Payment</h2><p>{where}</p>{together && <p>One price covers {together}. A payment counts for all of them.</p>}
      {key ? <><p className="font-semibold">Did {k.name}&rsquo;s money arrive in your bank account?{open && ` It should be ${open.amount} with the reference ${open.number}.`} This adds one month{k.stage === 'stopped' ? ' and their website goes live again' : ''}.</p>
        <div className="flex flex-wrap gap-2"><button disabled={busy} onClick={() => start(async () => { setSay(await recordPayment(k.id, key)); setKey(''); })} className="btn btn-main">Yes, add one month</button><button onClick={() => setKey('')} className="btn btn-line">Not yet</button></div></>
        : <button onClick={() => { setSay({}); setKey(crypto.randomUUID()); }} className={`btn ${k.stage === 'stopped' || k.stage === 'late' ? 'btn-main' : 'btn-line'}`}>Payment arrived</button>}
      {(say.error || say.ok) && <p role={say.error ? 'alert' : 'status'} className={`font-semibold ${say.error ? 'text-alert' : ''}`}>{say.error ?? say.ok}</p>}
      {invoices.length > 0 && <ul aria-label="Invoices" className="tab-nums w-full">{invoices.map((i) => <li key={i.id} className="border-t border-line"><a href={`/control/kitchens/${k.id}/invoice/${i.id}`} target="_blank" rel="noreferrer" className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 py-2.5"><span className="font-semibold underline underline-offset-4">{i.number}</span><span className="text-muted">{i.amount}, {i.state.toLowerCase()}, due {i.due}</span></a></li>)}</ul>}
    </section>
  );
}

export function Row({ k }: { k: KitchenLine }) {
  return (
    <li className="relative grid items-center gap-x-6 gap-y-2 border-b border-line p-5 transition-colors hover:bg-soft/70 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_170px_auto]">
      <div className="min-w-0"><h3 className="text-xl font-extrabold"><Link href={`/control/kitchens/${k.id}`} className="after:absolute after:inset-0 after:content-['']">{k.name}</Link></h3><p className="truncate text-muted">{[k.kind, k.address].filter(Boolean).join(', ')}</p></div>
      <div className="min-w-0"><p className="truncate font-semibold">{k.owner}</p><p className="text-muted">{planName(k.plan)}</p></div>
      <div className="tab-nums md:text-right"><p className="text-lg font-extrabold">{whole(k.cents)}</p><p className="text-muted">{count(k.orders, 'order')} in 30 days</p></div>
      <div className="md:min-w-48 md:text-right"><Pill k={k} /></div>
    </li>
  );
}

/** The sign-in details are shown once, so sending them on is one tap. */
export function LoginCard({ login }: { login: Login }) {
  const [copied, setCopied] = useState('');
  const words = `Hi ${login.owner.split(' ')[0]}, ${login.kitchen} is ready on Takeaway Pro.\n\nYour website: ${login.site}\nRun your kitchen: ${login.site}/admin\nEmail: ${login.email}\nPassword: ${login.password}`;
  return (
    <section aria-label="Sign-in details" className="flex flex-col gap-4 rounded-[26px] bg-[#fcd95b] p-6">
      <div><h2 className="text-2xl font-extrabold">Sign-in for {login.owner}</h2><p>The password is shown only this once. Send it now.</p></div>
      <dl className="grid gap-3">{[['Website', login.site], ['Staff sign-in', `${login.site}/admin`], ['Email', login.email], ['Password', login.password]].map(([a, b]) => <div key={a} className="border-t border-ink/20 pt-2"><dt className="text-[15px] font-semibold">{a}</dt><dd className="text-lg font-bold break-all select-all">{b}</dd></div>)}</dl>
      <div className="flex flex-wrap gap-2"><a href={whatsapp(login.phone, words)} target="_blank" rel="noreferrer" className="btn btn-main">Send on WhatsApp</a><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(words); setCopied('Copied'); } catch { setCopied('Copying is blocked here. Select the details above instead.'); } }} className="btn btn-line">Copy all</button><a href={login.site} target="_blank" rel="noreferrer" className="btn btn-line">Open website</a></div>
      {copied && <p role="status" className="font-semibold">{copied}</p>}
    </section>
  );
}
