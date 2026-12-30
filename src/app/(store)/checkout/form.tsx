'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useCart } from '@/components/cart';
import { DocketLines, ModePicker } from '@/components/docket';
import { rand } from '@/lib/format';
import type { Card } from '@/lib/meal-card';
import { freeMealValue, orderTotals } from '@/lib/pricing';
import { checkout, tryVoucher } from '../actions';

/** The shared Takeaway Pro site passes its own, tied to one kitchen. */
export type Act = { checkout: typeof checkout; tryVoucher: typeof tryVoucher };

type Time = { iso: string; day: string; time: string };
type Props = {
  shop: { online: boolean; payAtCounter: boolean; payAtDoor: boolean; paused: boolean; delivery: boolean; collection: boolean; address: string; prep: number; pointValueCents: number; freeMealMaxCents: number; rewards: boolean; whatsapp: boolean; vatRateBp: number; minOrderCents: number; vat: boolean; openNow: boolean };
  zones: { id: string; name: string; feeCents: number; minutes: number; times: Time[] }[];
  collectTimes: Time[];
  me: { name: string; email: string; phone: string; points: number; card: Card | null; address: string; zone: string } | null;
  act?: Act;
  menuHref?: string;
};
const Row = ({ a, b }: { a: string; b: string }) => <div className="flex justify-between gap-4"><span>{a}</span><span>{b}</span></div>;

export function CheckoutForm({ shop, zones, collectTimes, me, act = { checkout, tryVoucher }, menuHref = '/#menu' }: Props) {
  const cart = useCart();
  const delivery = cart.mode === 'DELIVERY';
  const [f, setF] = useState({ name: me?.name ?? '', phone: me?.phone ?? '', email: me?.email ?? '', address: me?.address ?? '', zone: me?.zone || (zones.length === 1 ? zones[0]!.id : ''), notes: '', when: shop.openNow ? '' : 'later', day: '', iso: '', code: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const [opt, setOpt] = useState({ whatsapp: shop.whatsapp, marketing: false, points: false, meal: false });
  const [payHere, setPayHere] = useState(!shop.online);
  const [voucher, setVoucher] = useState<{ code: string; discountCents: number } | null>(null);
  const [voucherNote, setVoucherNote] = useState('');
  const [problem, setProblem] = useState<{ error: string; field?: string } | null>(null);
  const [busy, start] = useTransition();
  const alertRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (problem) alertRef.current?.focus(); }, [problem]);
  // A changed docket can change what the voucher is worth, so it is checked again.
  useEffect(() => { setVoucher(null); setVoucherNote(''); }, [cart.subtotalCents]);

  const zone = zones.find((z) => z.id === f.zone);
  const times = delivery ? (zone?.times ?? []) : collectTimes;
  const days = [...new Set(times.map((t) => t.day))];
  const day = days.includes(f.day) ? f.day : (days[0] ?? '');
  const dayTimes = times.filter((t) => t.day === day);
  const iso = dayTimes.some((t) => t.iso === f.iso) ? f.iso : (dayTimes[0]?.iso ?? '');
  const mealOff = me?.card?.ready ? freeMealValue(cart.lines.map((l) => l.unitCents), shop.freeMealMaxCents) : 0;
  const totals = orderTotals({
    subtotalCents: cart.subtotalCents, freeMealCents: opt.meal ? mealOff : 0, voucher: voucher ? { code: voucher.code, kind: 'AMOUNT', value: voucher.discountCents, minSpendCents: 0 } : null,
    points: opt.points ? (me?.points ?? 0) : 0, pointValueCents: shop.pointValueCents, deliveryCents: delivery ? (zone?.feeCents ?? 0) : 0, vatRateBp: shop.vatRateBp,
  });

  const siteOk = delivery ? shop.payAtDoor : shop.payAtCounter;
  // Changing between delivery and collection can take the choice away.
  const onSite = siteOk && (payHere || !shop.online) && totals.totalCents > 0;
  const inPerson = delivery ? 'Pay the driver at the door' : 'Pay when you collect';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    start(async () => {
      try {
        const r = await act.checkout({
          lines: cart.lines.map((l) => ({ itemId: l.itemId, optionIds: l.optionIds, qty: l.qty, note: l.note })), type: cart.mode,
          name: f.name, phone: f.phone, email: f.email, zoneId: delivery ? f.zone : undefined, address: delivery ? f.address : undefined, notes: f.notes,
          scheduledFor: f.when === 'later' && iso ? iso : undefined, voucherCode: voucher?.code, usePoints: opt.points, useFreeMeal: opt.meal && mealOff > 0, payOnSite: onSite, whatsappOptIn: opt.whatsapp, marketingOptIn: opt.marketing,
        });
        if ('url' in r) window.location.assign(r.url);
        else setProblem(r);
      } catch { setProblem({ error: 'We could not reach the kitchen. Check your connection and try again. Nothing was charged.' }); }
    });
  };
  const applyVoucher = () => start(async () => {
    const r = await act.tryVoucher(f.code, f.email, cart.subtotalCents);
    if ('error' in r) { setVoucher(null); setVoucherNote(r.error); } else { setVoucher(r); setVoucherNote(`${r.code} takes ${rand(r.discountCents)} off`); }
  });
  const invalid = (k: string) => ({ 'aria-invalid': problem?.field === k || undefined });

  if (cart.ready && !cart.lines.length)
    return <div className="mx-auto flex min-h-[60dvh] max-w-xl flex-col justify-center gap-4 p-6"><h1 className="title text-5xl">Your docket is empty</h1><p className="text-lg">Add a meal and come back to pay.</p><Link href={menuHref} className="btn btn-main self-start">Open the menu</Link></div>;

  return (
    <form onSubmit={submit}>
      {/* Locked until the page is ready, so an early tap on a slow phone is never lost. */}
      <fieldset disabled={!cart.ready} data-wait className="mx-auto grid max-w-6xl min-w-0 items-start gap-6 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
      <div className="flex flex-col gap-6">
        <h1 className="title text-4xl sm:text-5xl">Checkout</h1>
        <section className="flex flex-col gap-5 rounded-[28px] border border-line bg-surface p-5 text-ink sm:p-7">
          <h2 className="text-xl font-bold">Where and when</h2>
          <ModePicker delivery={shop.delivery} collection={shop.collection} />
          {delivery ? (
            <>
              <label className="label">Your area<select required className="field" value={f.zone} onChange={set('zone')}><option value="">Choose your area</option>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}, {rand(z.feeCents)}</option>)}</select></label>
              <label className="label">Street address<input required className="field" autoComplete="street-address" maxLength={200} value={f.address} onChange={set('address')} {...invalid('address')} /></label>
            </>
          ) : <p className="text-lg">Collect from {shop.address}</p>}
          <fieldset className="flex flex-col gap-1">
            <legend className="font-bold">Time</legend>
            <label className={`flex min-h-11 items-center gap-3 ${shop.openNow ? '' : 'text-muted'}`}><input type="radio" name="when" className="size-5" disabled={!shop.openNow} checked={f.when === ''} onChange={() => setF({ ...f, when: '' })} />{shop.openNow ? `As soon as possible, about ${shop.prep + (delivery ? (zone?.minutes ?? 0) : 0)} minutes` : 'As soon as possible is off while we are closed'}</label>
            <label className="flex min-h-11 items-center gap-3"><input type="radio" name="when" className="size-5" checked={f.when === 'later'} onChange={() => setF({ ...f, when: 'later' })} />Schedule for later</label>
          </fieldset>
          {f.when === 'later' && (times.length ? (
            <div className="grid grid-cols-2 gap-4">
              <label className="label">Day<select className="field" value={day} onChange={set('day')}>{days.map((d) => <option key={d}>{d}</option>)}</select></label>
              <label className="label">Time<select className="field" value={iso} onChange={set('iso')}>{dayTimes.map((t) => <option key={t.iso} value={t.iso}>{t.time}</option>)}</select></label>
            </div>
          ) : <p>{delivery && !zone ? 'Choose your area to see delivery times.' : 'No times are open in the next three days.'}</p>)}
        </section>
        <section className="flex flex-col gap-5 rounded-[28px] border border-line bg-surface p-5 text-ink sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="text-xl font-bold">Your details</h2>{!me && shop.rewards && <Link href="/account" className="font-bold underline">Sign in to use {shop.pointValueCents ? 'points' : 'your meal card'}</Link>}</div>
          <label className="label">Name<input required className="field" autoComplete="name" maxLength={80} value={f.name} onChange={set('name')} {...invalid('name')} /></label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="label">Cell number<input required className="field" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} {...invalid('phone')} /></label>
            <label className="label">Email for your receipt<input required className="field" type="email" autoComplete="email" readOnly={!!me} value={f.email} onChange={set('email')} {...invalid('email')} /></label>
          </div>
          <label className="label">Note for the kitchen or driver<input className="field" maxLength={300} value={f.notes} onChange={set('notes')} /></label>
          <div>
            {shop.whatsapp && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={opt.whatsapp} onChange={(e) => setOpt({ ...opt, whatsapp: e.target.checked })} />Send order updates to my WhatsApp</label>}
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={opt.marketing} onChange={(e) => setOpt({ ...opt, marketing: e.target.checked })} />Tell me about specials and vouchers</label>
          </div>
        </section>
        {siteOk && totals.totalCents > 0 && (
          <fieldset className="flex flex-col gap-1 rounded-[28px] border border-line bg-surface p-5 text-ink sm:p-7">
            <legend className="float-left mb-2 w-full text-xl font-bold">How do you want to pay?</legend>
            {shop.online && <label className="flex min-h-11 items-center gap-3 text-lg"><input type="radio" name="pay" className="size-5" checked={!onSite} onChange={() => setPayHere(false)} />Pay online now</label>}
            <label className="flex min-h-11 items-center gap-3 text-lg"><input type="radio" name="pay" className="size-5" checked={onSite} onChange={() => setPayHere(true)} />{inPerson}</label>
            {onSite && <p className="text-muted">Cash or card. The kitchen starts on your order straight away, so please be there.</p>}
          </fieldset>
        )}
      </div>
      <aside aria-label="Order summary" className="lg:sticky lg:top-[calc(var(--head)+14px)]">
        <div className="slip px-6 py-6">
          <h2 className="title text-2xl">Your docket</h2>
          <DocketLines />
          <div className="flex items-end gap-2 pt-4"><label className="label flex-1">Promo code<input className="field uppercase" value={f.code} onChange={set('code')} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (f.code) applyVoucher(); } }} /></label><button type="button" disabled={busy || !f.code} onClick={applyVoucher} className="btn btn-line">Apply</button></div>
          <p role="status" className={`min-h-6 pt-1 font-semibold ${voucher ? '' : 'text-alert'}`}>{voucherNote}</p>
          {mealOff > 0 && <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" className="size-5" checked={opt.meal} onChange={(e) => setOpt({ ...opt, meal: e.target.checked })} />Use my free meal, worth {rand(mealOff)}</label>}
          {me && me.points > 0 && shop.pointValueCents > 0 && <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" className="size-5" checked={opt.points} onChange={(e) => setOpt({ ...opt, points: e.target.checked })} />Use my {me.points} points, worth {rand(me.points * shop.pointValueCents)}</label>}
          <div className="tab-nums flex flex-col gap-1.5 border-t border-line pt-3 text-lg">
            <Row a="Meals" b={rand(cart.subtotalCents)} />
            {totals.freeMealCents > 0 && <Row a="Free meal" b={rand(-totals.freeMealCents)} />}
            {totals.discountCents > 0 && <Row a={`Promo code ${voucher!.code}`} b={rand(-totals.discountCents)} />}
            {totals.loyaltyCents > 0 && <Row a={`${totals.pointsRedeemed} points`} b={rand(-totals.loyaltyCents)} />}
            {delivery && <Row a="Delivery" b={zone ? rand(zone.feeCents) : 'Choose area'} />}
            <div className="mt-1 flex items-baseline justify-between border-t border-line pt-3" aria-live="polite"><span className="text-lg font-semibold">Total</span><span className="title text-3xl">{rand(totals.totalCents)}</span></div>
            <p className="text-[15px] text-muted">{shop.vat ? 'VAT is included. ' : ''}{shop.rewards && shop.pointValueCents > 0 ? `You earn ${totals.pointsEarned} points.` : ''}</p>
          </div>
          {problem && <p ref={alertRef} tabIndex={-1} role="alert" className="mt-3 rounded-[14px] border-2 border-alert p-3 font-bold text-alert">{problem.error}</p>}
          <button disabled={busy || shop.paused || !cart.ready || cart.lines.some((l) => l.problem)} className="btn btn-main tab-nums mt-4 min-h-14 w-full text-lg">{shop.paused ? 'Orders are paused' : busy ? 'One moment' : onSite ? 'Place order' : `Pay ${rand(totals.totalCents)}`}</button>
          <p className="pt-3 text-[15px] text-muted">{onSite ? `You pay ${rand(totals.totalCents)} ${delivery ? 'when the driver arrives' : 'when you collect'}.` : 'You pay on Paystack\u2019s secure page. We never see your card number.'}</p>
        </div>
      </aside>
      </fieldset>
    </form>
  );
}
