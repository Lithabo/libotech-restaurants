'use client';
import { useState, useTransition } from 'react';
import { Bars } from '@/app/admin/(desk)/sales/bars';
import { ActionForm } from '@/components/admin';
import { kinds, plans } from '@/lib/plans';
import { looks } from '@/lib/samples';
import { setKitchen } from '../actions';
import { addSample, newLogin, saveKitchen, type Login } from './kitchen-actions';
import { count, whatsapp, whole, type InvoiceLine, type KitchenLine } from './lines';
import { LoginCard, Paid, Pill, Power } from './parts';

export type More = { theme: string; signIn: string; invoices: InvoiceLine[]; together: string; steps: [string, boolean][]; bars: { tick: string; label: string; cents: number; orders: number }[]; meals: { name: string; n: number }[]; log: { id: string; when: string; who: string; what: string }[] };

export function KitchenDetail({ k, more }: { k: KitchenLine; more: More }) {
  const [busy, start] = useTransition();
  const [login, setLogin] = useState<Login | null>(null);
  const [sure, setSure] = useState(false);
  const [say, setSay] = useState<{ at: string; text: string; bad?: boolean }>({ at: '', text: '' });
  const told = (at: string) => say.at === at && say.text && <p role={say.bad ? 'alert' : 'status'} className={`font-semibold ${say.bad ? 'text-alert' : ''}`}>{say.text}</p>;
  const left = more.steps.filter(([, done]) => !done).length;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0"><h1 className="title text-4xl break-words sm:text-5xl">{k.name}</h1><p className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 text-lg"><Pill k={k} /><a href={k.site} target="_blank" rel="noreferrer" className="font-semibold break-all underline underline-offset-4">{k.site.replace(/^https?:\/\//, '')}</a></p></div>
        <div className="flex flex-wrap gap-2">{k.phone && <><a href={`tel:${k.phone.replace(/\s/g, '')}`} className="btn btn-line">Call</a><a href={whatsapp(k.phone)} target="_blank" rel="noreferrer" className="btn btn-line">WhatsApp</a></>}<a href={`mailto:${k.email}`} className="btn btn-line">Email</a><a href={k.site} target="_blank" rel="noreferrer" className="btn btn-main">Open website</a></div>
      </div>
      {login && <LoginCard login={login} />}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <dl className="card tab-nums grid grid-cols-2 gap-5 p-6 sm:grid-cols-4">{[[whole(k.cents), 'sold in 30 days'], [String(k.orders), 'orders in 30 days'], [String(k.meals), k.meals === 1 ? 'meal' : 'meals'], [String(k.people), k.people === 1 ? 'person' : 'people']].map(([n, name]) => <div key={name} className="flex flex-col-reverse justify-end"><dt className="text-muted">{name}</dt><dd className="text-3xl font-extrabold">{n}</dd></div>)}</dl>
          {k.orders > 0 && <Bars bars={more.bars} title="Sales, last 30 days" />}
          {more.meals.length > 0 && <section className="card p-6"><h2 className="pb-2 text-2xl font-extrabold">Best sellers</h2><ul className="tab-nums">{more.meals.map((x) => <li key={x.name} className="flex justify-between gap-4 border-t border-line py-2.5"><span className="font-semibold">{x.name}</span><span>{x.n} sold</span></li>)}</ul></section>}
          <section className="card p-6"><h2 className="pb-4 text-2xl font-extrabold">Kitchen details</h2>
            <ActionForm action={saveKitchen.bind(null, k.id)} button="Save details">
              <label className="label">Kitchen name<input name="name" required maxLength={60} defaultValue={k.name} className="field" /></label>
              <label className="label">Address<input name="address" required maxLength={160} defaultValue={k.address} className="field" /></label>
              <div className="grid gap-4 sm:grid-cols-2"><label className="label">Phone<input name="phone" required type="tel" defaultValue={k.phone} className="field" /></label><label className="label">Email<input name="email" required type="email" defaultValue={k.email} className="field" /></label>
                <label className="label">Kind of kitchen<select name="kind" required defaultValue={kinds.includes(k.kind) ? k.kind : ''} className="field"><option value="" disabled>Choose one</option>{kinds.map((x) => <option key={x}>{x}</option>)}</select></label><label className="label">Look of the website<select name="theme" defaultValue={more.theme} className="field">{looks.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label></div>
            </ActionForm></section>
        </div>
        <div className="flex flex-col gap-6">
          <section className="card flex flex-col gap-4 p-6"><h2 className="text-2xl font-extrabold">Online ordering</h2><p>{k.stage === 'stopped' ? 'This kitchen is paused because it is not paid. Its menu and sales are kept.' : k.state === 'ACTIVE' ? 'This kitchen can take orders.' : k.state === 'PENDING' ? 'Call the owner first. Switching it on starts their 14 free days.' : 'This kitchen cannot take orders. Its menu and sales are kept.'}</p><Power k={k} />
            <label className="label border-t border-line pt-4">Plan<select key={k.plan} disabled={busy} defaultValue={k.plan} onChange={(e) => { const plan = e.target.value; start(async () => { const r = await setKitchen(k.id, null, plan); setSay({ at: 'plan', text: r.error ?? r.ok ?? '', bad: !!r.error }); }); }} className="field">{plans.map((p) => <option key={p.id} value={p.id}>{p.name}: {p.size.toLowerCase()}</option>)}</select></label>{told('plan')}</section>
          {k.state !== 'PENDING' && <Paid k={k} invoices={more.invoices} together={more.together} />}
          <section className="card flex flex-col gap-3 p-6"><h2 className="text-2xl font-extrabold">{left ? `${count(left, 'step')} to go` : 'All set up'}</h2>
            <ul>{more.steps.map(([name, done]) => <li key={name} className="flex min-h-11 items-center gap-3 border-t border-line py-2"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden className="shrink-0"><circle cx="11" cy="11" r="10" fill={done ? '#0f4a39' : 'none'} stroke={done ? '#0f4a39' : '#7c8883'} strokeWidth="2" />{done && <path d="M6.500 11.500l3 3 6-6.500" fill="none" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" />}</svg><span className={done ? 'text-muted' : 'font-semibold'}>{name}<span className="sr-only">{done ? ', done' : ', not done yet'}</span></span></li>)}</ul>
            {k.meals === 0 && <button disabled={busy} onClick={() => start(async () => { const r = await addSample(k.id); setSay({ at: 'menu', text: r.error ?? r.ok ?? '', bad: !!r.error }); })} className="btn btn-main self-start">Add a sample menu</button>}{told('menu')}</section>
          <section className="card flex flex-col items-start gap-3 p-6"><h2 className="text-2xl font-extrabold">Owner sign-in</h2><p className="break-words"><strong>{k.owner}</strong><br />{more.signIn || 'No email sign-in'}</p>
            {more.signIn && (sure ? <><p className="font-semibold">Make a new password? The old one stops working and {k.owner} is signed out.</p><div className="flex flex-wrap gap-2"><button disabled={busy} onClick={() => start(async () => { const r = await newLogin(k.id); setSure(false); setSay({ at: 'login', text: r.error ?? '', bad: !!r.error }); if (r.login) { setLogin(r.login); scrollTo({ top: 0 }); } })} className="btn btn-main">Yes, make one</button><button onClick={() => setSure(false)} className="btn btn-line">Cancel</button></div></> : <button onClick={() => setSure(true)} className="btn btn-line">Make a new password</button>)}{told('login')}</section>
          <section className="card p-6"><h2 className="pb-2 text-2xl font-extrabold">What happened</h2><ul>{more.log.map((x) => <li key={x.id} className="border-t border-line py-2.5"><p className="font-semibold">{x.what}</p><p className="text-[15px] text-muted">{x.who}, {x.when}</p></li>)}</ul></section>
        </div>
      </div>
    </div>
  );
}
