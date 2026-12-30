import type { CheckoutInput, CheckoutResult } from '@/app/(store)/actions';
import { orderNo, rand } from '@/lib/format';
import { priceLine } from '@/lib/pricing';
import { changed, liveMenu, s, stockOf, zones } from '../store';
export async function checkout(o: CheckoutInput): Promise<CheckoutResult> {
  if (!/^(\+?27|0)\d{9}$/.test(o.phone.replace(/[\s()-]/g, ''))) return { error: 'Enter a cell number like 082 123 4567.', field: 'phone' };
  const items = liveMenu().flatMap((c) => c.items), zone = zones.find((z) => z.id === o.zoneId);
  let total = o.type === 'DELIVERY' ? zone?.feeCents ?? 0 : 0;
  const lines: { id: string; text: string; extra: string; price: string }[] = [], need = new Map<string, number>();
  try {
    for (const [i, l] of o.lines.entries()) { const it = items.find((x) => x.id === l.itemId)!; const p = priceLine(it, l.optionIds, l.qty); total += p.lineCents; lines.push({ id: String(i), text: `${l.qty} ${it.name}`, extra: [...p.options.map((x) => x.name), l.note].filter(Boolean).join(', '), price: rand(p.lineCents) }); for (const r of s.recipe.filter((x) => x.meal === l.itemId)) need.set(r.item, (need.get(r.item) ?? 0) + r.qty * l.qty); }
  } catch (e) { return { error: (e as Error).message }; }
  for (const [k, n] of need) if (stockOf(k).qty < n) return { error: `There is not enough ${k.toLowerCase()} left. Choose fewer.` };
  for (const [k, n] of need) stockOf(k).qty -= n;
  const number = orderNo(s.next++), id = `web-${number}`, now = new Date().toTimeString().slice(0, 5);
  s.orders = [...s.orders, { id, number, status: 'RECEIVED', type: o.type, till: false, table: '', how: 'online', owes: o.payOnSite, name: o.name, phone: o.phone, address: o.address ? `${o.address}, ${zone?.name ?? ''}` : '', notes: o.notes ?? '', total: rand(total), due: '', paid: now, waited: 0, lines }];
  s.placed = { id, number, status: 'RECEIVED', type: o.type, to: o.address ?? '', total: rand(total), lines, times: { RECEIVED: now } };
  changed();
  return { url: '#track' };
}
export async function tryVoucher(): Promise<{ code: string; discountCents: number } | { error: string }> { return { error: 'There are no vouchers in this preview. You make your own under Promotions.' }; }
