import { priceLine } from '@/lib/pricing';
import { rand, orderNo } from '@/lib/format';
import { changed, liveMenu, s, stockOf } from '../store';
export type CashUp = { error: string } | { floatCents: number; cashCents: number; cardCents: number; sales: number; expectedCents: number; countedCents: number; differenceCents: number };
export async function enterPin(id: string, pin: string, float?: number) {
  if (s.pins[id] !== pin) return { error: 'That PIN is not right.' };
  if (!s.shifts[id] && float === undefined) return { needsFloat: true };
  s.shift = s.shifts[id] ??= { who: id, float: float!, cash: 0, card: 0, sales: 0 }; changed(); return {};
}
export async function lockTill() { s.shift = null; changed(); return {}; }
export async function sell(sale: { key: string; lines: { itemId: string; optionIds: string[]; qty: number; note: string }[]; name: string; table: string; method: 'cash' | 'card'; tenderedCents?: number }) {
  if (s.seen[sale.key]) return s.seen[sale.key]!;
  const items = liveMenu().flatMap((c) => c.items);
  let total = 0; const lines = [];
  try { for (const [i, l] of sale.lines.entries()) { const it = items.find((x) => x.id === l.itemId)!; const p = priceLine(it, l.optionIds, l.qty); total += p.lineCents; lines.push({ id: String(i), text: `${l.qty} ${it.name}`, extra: [...p.options.map((o) => o.name), l.note].filter(Boolean).join(', ') }); } } catch (e) { return { error: (e as Error).message }; }
  const need = new Map<string, number>();
  for (const l of sale.lines) for (const r of s.recipe.filter((x) => x.meal === l.itemId)) need.set(r.item, (need.get(r.item) ?? 0) + r.qty * l.qty);
  for (const [k, n] of need) if (stockOf(k).qty < n) return { error: `There is not enough ${k.toLowerCase()} left. Choose fewer.` };
  const given = sale.method === 'cash' ? sale.tenderedCents ?? total : total;
  if (given < total) return { error: 'That is less than the total. Check the cash you were given.' };
  for (const [k, n] of need) stockOf(k).qty -= n;
  const number = s.next++;
  s.orders = [...s.orders, { id: sale.key, number: orderNo(number), status: 'RECEIVED', type: 'COLLECTION', till: true, table: sale.table, how: sale.method === 'cash' ? 'in cash' : 'by card', name: sale.name.trim() || 'Walk-in', phone: '', address: '', notes: '', total: rand(total), due: '', paid: new Date().toTimeString().slice(0, 5), waited: 0, lines }];
  const sh = s.shift!; sh.sales++; sh[sale.method] += total;
  const here = s.mine[0]!; s.mine = [{ ...here, orders: here.orders + 1, cents: here.cents + total, till: here.till + 1, waiting: here.waiting + 1, low: s.stock.filter((x) => x.qty <= x.lowAt).length }, ...s.mine.slice(1)];
  const done = (s.seen[sale.key] = { number, totalCents: total, changeCents: given - total }); changed(); return done;
}
export async function cashUp(counted: number): Promise<CashUp> {
  const x = s.shift!; const expected = x.float + x.cash; delete s.shifts[x.who];
  return { floatCents: x.float, cashCents: x.cash, cardCents: x.card, sales: x.sales, expectedCents: expected, countedCents: counted, differenceCents: counted - expected };
}
