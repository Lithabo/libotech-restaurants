import { longDate, rand } from '@/lib/format';
import { standing, type Stage } from '@/lib/billing';
import type { KitchenRow } from '@/lib/platform';

export type KitchenLine = { id: string; name: string; kind: string; plan: string; state: 'PENDING' | 'ACTIVE' | 'SUSPENDED'; site: string; address: string; phone: string; email: string; owner: string; trial: number | null; stage: Stage; due: string; stops: string; joined: string; last: string; orders: number; cents: number; meals: number; people: number };
export type InvoiceLine = { id: string; number: string; amount: string; due: string; state: string; open: boolean };
export function line(k: KitchenRow, site: string): KitchenLine {
  const pay = standing(k);
  return { id: k.id, name: k.name, kind: k.kind, plan: k.plan, state: k.state, site, address: k.address, phone: k.phone, email: k.email, owner: k.owner ?? '', stage: pay.stage, due: pay.due ? longDate(pay.due) : '', stops: pay.stop ? longDate(pay.stop) : '', trial: k.trialEndsAt && !k.paidUntil ? Math.ceil((k.trialEndsAt.getTime() - Date.now()) / 86_400_000) : null, joined: longDate(k.createdAt), last: k.lastOrder ? longDate(k.lastOrder) : '', orders: Number(k.orders), cents: Number(k.cents), meals: Number(k.meals), people: Number(k.people) };
}

export const whole = (c: number) => rand(Math.round(c / 100) * 100);
export const count = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const status = (k: KitchenLine) => (k.state === 'PENDING' ? 'Waiting for you' : k.state === 'SUSPENDED' ? 'Switched off' : k.stage === 'stopped' ? 'Paused, not paid' : k.stage === 'late' ? 'Payment late' : k.trial === null ? (k.due ? `Paid until ${k.due}` : 'On') : k.trial > 0 ? `Free trial, ${count(k.trial, 'day')} left` : 'Free trial ended');
export { whatsapp } from '@/lib/social';
/** What needs a person at LiboTech to act, most urgent first. A kitchen gets the first week of its trial before we ask about orders. */
export function todo(kitchens: KitchenLine[]): { k: KitchenLine; why: string }[] {
  const on = kitchens.filter((k) => k.state === 'ACTIVE');
  return [
    ...kitchens.filter((k) => k.state === 'PENDING').map((k) => ({ k, why: `Applied ${k.joined}. Call ${k.owner || 'the owner'}, then switch it on.` })),
    ...on.filter((k) => k.stage === 'stopped').map((k) => ({ k, why: `Paused on ${k.stops}, because it is not paid. Open it when the money arrives.` })),
    ...on.filter((k) => k.stage === 'late').map((k) => ({ k, why: `Payment was due on ${k.due}. It pauses by itself on ${k.stops}.` })),
    ...on.filter((k) => k.stage === 'today').map((k) => ({ k, why: `${k.trial === null ? 'Payment is due today' : 'The free days end today'}. It pauses by itself on ${k.stops}.` })),
    ...on.filter((k) => k.trial !== null && k.trial <= 5 && k.stage === 'soon').map((k) => ({ k, why: `${status(k)}. Ask which plan they want.` })),
    ...on.filter((k) => !k.meals).map((k) => ({ k, why: 'It is on, but it has no menu yet.' })),
    ...on.filter((k) => k.meals && !k.orders && !(k.trial !== null && (k.trial > 7 || k.trial <= 5))).map((k) => ({ k, why: `${k.last ? 'No orders in 30 days' : 'No orders yet'}. See if they need help.` })),
  ];
}
