'use client';
import Link from 'next/link';
import { useActionState, useEffect, useRef, useTransition } from 'react';
import { Chat } from '@/components/social';
import { dayName } from '@/lib/format';
import { whatsapp } from '@/lib/social';
import { askCatering, type CateringState } from '../actions';

export function CateringForm({ shop, today }: { shop: { name: string; phone: string; whatsapp: string }; today: string }) {
  const [s, act, busy] = useActionState(askCatering, {} as CateringState);
  const [, start] = useTransition();
  const done = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (s.sent) done.current?.focus(); }, [s.sent]);
  const card = 'flex flex-col gap-5 rounded-[28px] border border-line bg-surface p-5 text-ink sm:p-7';
  if (s.sent) {
    const r = s.sent;
    return (
      <div className={card}>
        <h2 ref={done} tabIndex={-1} className="title text-3xl">Thank you, {r.name.split(' ')[0]}</h2>
        <p className="text-lg">{shop.name} has your request for {r.guests} people on {dayName(r.date)}. They will call or WhatsApp you with a price.</p>
        {shop.whatsapp && <><p className="text-lg">In a hurry? Send it on WhatsApp too.</p><a className="btn btn-main self-start" target="_blank" rel="noreferrer" href={whatsapp(shop.whatsapp, `Hi ${shop.name}, I am ${r.name}. I asked for a catering price on your website: ${r.guests} people on ${dayName(r.date)}, at ${r.place}.${r.message ? ` ${r.message}` : ''}`)}><Chat />Send on WhatsApp</a></>}
        <Link href="/" className="font-bold underline underline-offset-4">Back to the menu</Link>
      </div>
    );
  }
  return (
    <form className={card} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(() => act(f)); }}>
      <label className="label">Your name<input name="name" required maxLength={80} autoComplete="name" className="field" /></label>
      <label className="label">Cell number<input name="phone" required type="tel" autoComplete="tel" className="field" /></label>
      <div className="grid gap-5 sm:grid-cols-2"><label className="label">Date of the function<input name="date" required type="date" min={today} className="field" /></label><label className="label">How many people<input name="guests" required type="number" inputMode="numeric" min={1} max={5000} className="field" /></label></div>
      <label className="label">Where is it<input name="place" required maxLength={120} placeholder="Area or address" className="field" /></label>
      <label className="label">What would you like<textarea name="message" rows={4} maxLength={600} placeholder="Platters, braai meat, salads, sweets" className="field" /></label>
      {s.error && <p role="alert" className="font-bold text-alert">{s.error}</p>}
      <button disabled={busy} className="btn btn-main min-h-14 text-lg">{busy ? 'Sending' : 'Send my request'}</button>
      <p className="text-[15px] text-muted">{shop.name} uses these details only to answer you. Nothing is booked or paid yet.</p>
    </form>
  );
}
