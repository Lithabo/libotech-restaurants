'use client';
import { useState } from 'react';
import { ActionForm } from '@/components/admin';
import { kinds, plans } from '@/lib/plans';
import { looks } from '@/lib/samples';
import { apply } from '../actions';

const tidy = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export function StartForm({ base, plan }: { base: string; plan: string }) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState<string | null>(null);
  const address = slug ?? tidy(name);
  return (
    <ActionForm action={apply} button="Send to LiboTech" className="gap-8">
      <fieldset className="flex flex-col gap-4"><legend className="title float-left mb-4 w-full text-3xl">Your kitchen</legend>
        <label className="label">Kitchen name<input name="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="field" /></label>
        <label className="label">Web address<span className="flex items-center"><input name="slug" required maxLength={40} value={address} onChange={(e) => setSlug(e.target.value.toLowerCase())} className="field rounded-r-none" /><span className="grid min-h-12 shrink-0 place-items-center rounded-r-ui bg-ink px-3 font-semibold text-surface">.{base}</span></span></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="label">What kind of kitchen?<select name="kind" required defaultValue="" className="field"><option value="" disabled>Choose one</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select></label><label className="label">Your plan<select name="plan" defaultValue={plan} className="field">{plans.map((p) => <option key={p.id} value={p.id}>{p.name}: {p.size.toLowerCase()}</option>)}</select></label></div>
        <label className="label">Street address or area<input name="address" required maxLength={160} autoComplete="street-address" className="field" /></label>
        <label className="label">Look of your ordering website<select name="theme" className="field">{looks.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <fieldset><legend className="font-bold">Do you make your own deliveries?</legend><div className="flex flex-wrap gap-x-8">{([['yes', 'Yes, we deliver'], ['no', 'No, collection only']] as const).map(([v, l]) => <label key={v} className="flex min-h-11 items-center gap-3"><input type="radio" name="ownDelivery" value={v} required className="size-5" />{l}</label>)}</div></fieldset>
        <fieldset><legend className="font-bold">Can customers pay on site, when they get their food?</legend><div className="flex flex-wrap gap-x-8">{([['yes', 'Yes, cash or card'], ['no', 'No, online only']] as const).map(([v, l]) => <label key={v} className="flex min-h-11 items-center gap-3"><input type="radio" name="payOnSite" value={v} required className="size-5" />{l}</label>)}</div></fieldset>
        <p className="text-muted">You can change both later in Settings.</p>
      </fieldset>
      <fieldset className="flex flex-col gap-4 border-t border-line pt-7"><legend className="title float-left mb-4 w-full text-3xl">You</legend>
        <label className="label">Your name<input name="owner" required maxLength={60} autoComplete="name" className="field" /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="label">Phone<input name="phone" required type="tel" autoComplete="tel" className="field" /></label><label className="label">Email<input name="email" required type="email" autoComplete="email" className="field" /></label></div>
        <label className="label">Choose a password<input name="password" required type="password" minLength={12} autoComplete="new-password" className="field" /><span className="font-normal text-muted">At least 12 characters. Three random words work well.</span></label>
      </fieldset>
      <p className="text-muted">LiboTech uses these details to check and set up your kitchen, and to contact you about it.</p>
    </ActionForm>
  );
}
