'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ActionForm } from '@/components/admin';
import { kinds, plans } from '@/lib/plans';
import { looks } from '@/lib/samples';
import { createKitchen, type Login } from './kitchen-actions';
import { LoginCard } from './parts';

const tidy = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export function NewKitchen({ base }: { base: string }) {
  const [made, setMade] = useState<{ login: Login; say: string } | null>(null);
  const [name, setName] = useState(''), [slug, setSlug] = useState<string | null>(null);
  if (made) return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6"><div role="status"><h1 className="title text-4xl">{made.say}</h1></div><LoginCard login={made.login} />
      <div className="flex flex-wrap gap-2"><Link href={`/control/kitchens/${made.login.id}`} className="btn btn-main">Open {made.login.kitchen}</Link><button onClick={() => { setMade(null); setName(''); setSlug(null); }} className="btn btn-line">Add another</button></div></div>
  );
  return (
    <div className="mx-auto max-w-3xl"><h1 className="title pb-2 text-4xl">Add a kitchen</h1><p className="pb-6 text-lg">Fill this in with your client. Their website is ready as soon as you save.</p>
      <ActionForm action={async (p, f) => { const r = await createKitchen(p, f); if (r.login) setMade({ login: r.login, say: r.ok ?? r.error ?? '' }); return { ok: r.ok, error: r.error }; }} button="Add kitchen" className="gap-6">
        <section className="card flex flex-col gap-4 p-6"><h2 className="text-2xl font-extrabold">The kitchen</h2>
          <label className="label">Kitchen name<input name="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="field" /></label>
          <label className="label">Web address<span className="flex items-center"><input name="slug" required maxLength={40} value={slug ?? tidy(name)} onChange={(e) => setSlug(e.target.value.toLowerCase())} className="field rounded-r-none" /><span className="grid min-h-12 shrink-0 place-items-center rounded-r-ui bg-ink px-3 font-semibold text-surface">.{base}</span></span></label>
          <div className="grid gap-4 sm:grid-cols-2"><label className="label">Kind of kitchen<select name="kind" required defaultValue="" className="field"><option value="" disabled>Choose one</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select></label><label className="label">Plan<select name="plan" className="field">{plans.map((p) => <option key={p.id} value={p.id}>{p.name}: {p.size.toLowerCase()}</option>)}</select></label></div>
          <label className="label">Look of the website<select name="theme" className="field">{looks.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
          <label className="label">Street address or area<input name="address" required maxLength={160} className="field" /></label>
        </section>
        <section className="card flex flex-col gap-4 p-6"><h2 className="text-2xl font-extrabold">The owner</h2>
          <label className="label">Owner&apos;s name<input name="owner" required maxLength={60} autoComplete="off" className="field" /></label>
          <div className="grid gap-4 sm:grid-cols-2"><label className="label">Phone<input name="phone" required type="tel" autoComplete="off" className="field" /></label><label className="label">Email<input name="email" required type="email" autoComplete="off" className="field" /></label></div>
          <p className="text-muted">We make a password for them. You see it once, and can send it on WhatsApp.</p>
        </section>
        <section className="card flex flex-col gap-1 p-6"><h2 className="pb-2 text-2xl font-extrabold">Start with</h2>
          <label className="flex min-h-14 items-start gap-3 py-2"><input type="checkbox" name="sample" defaultChecked className="mt-1 size-5 shrink-0" /><span><strong>A sample menu with photos</strong><br /><span className="text-muted">Good for showing a client. They change the meals and prices later.</span></span></label>
          <label className="flex min-h-14 items-start gap-3 py-2"><input type="checkbox" name="live" className="mt-1 size-5 shrink-0" /><span><strong>Switch it on now</strong><br /><span className="text-muted">Customers can order, and the 14 free days start today.</span></span></label>
        </section>
      </ActionForm></div>
  );
}
