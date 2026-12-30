// Practice data for the clickable preview. Prices, change and stock use the same rules as the real app.
import { useSyncExternalStore } from 'react';
import type { BoardOrder } from '@/app/admin/(desk)/board';
import type { KitchenCard } from '@/app/admin/(desk)/kitchens/view';
import type { PersonRow } from '@/app/admin/(desk)/people/view';
import type { KitchenLine } from '@/app/libotech/control/lines';
import type { Menu } from '@/lib/menu';
import { samples, sampleFor, type Look, type SampleId } from '@/lib/samples';

const uses: Record<string, [string, number][]> = { 'Double smash': [['Burger buns', 1], ['Beef patties', 2], ['Cheddar', 40]], 'Single smash': [['Burger buns', 1], ['Beef patties', 1], ['Cheddar', 20]], 'Peri-peri wings': [['Chicken wings', 450]], 'Wings for the table': [['Chicken wings', 1350]], 'Loaded fries': [['Chips', 350], ['Cheddar', 60]], Slaw: [['Cabbage', 180]], 'Ginger beer': [['Ginger beer 330 ml', 1]], Cola: [['Cola 330 ml', 1]],
  'Chicken and chips': [['Chicken pieces', 2], ['Chips', 250]], 'Chicken and rice': [['Chicken pieces', 2], ['Rice', 180]], 'Chicken and salad': [['Chicken pieces', 2], ['Salad', 150]], 'Three piece box': [['Chicken pieces', 3], ['Chips', 250]], 'Family tray': [['Chicken pieces', 8], ['Chips', 900]], 'Six hot wings': [['Wings', 6]], 'Twelve hot wings': [['Wings', 12]], 'Chicken curry and rice': [['Chicken curry', 300], ['Rice', 180]], 'Mutton curry and rice': [['Mutton curry', 300], ['Rice', 180]], 'Hot chips': [['Chips', 250]],
  'The Starter': [['Chips', 200], ['Atchar', 40]], 'The Full House': [['White loaves', 1], ['Chips', 200], ['Russians', 1], ['Eggs', 1], ['Atchar', 40]], 'The Family Loaf': [['White loaves', 1], ['Chips', 700], ['Russians', 3], ['Atchar', 120]], 'Mutton bunny': [['White loaves', 1], ['Mutton curry', 300]], 'Russian and chips': [['Chips', 400], ['Russians', 2]] };
const shelf = {
  chicken: [['Chicken pieces', 'each', 148, 60], ['Wings', 'each', 96, 48], ['Chips', 'g', 24000, 8000], ['Rice', 'g', 6500, 3000], ['Chicken curry', 'g', 7800, 3000], ['Mutton curry', 'g', 2400, 3000], ['Salad', 'g', 2600, 1000], ['Cabbage', 'g', 3900, 1500], ['Cola 330 ml', 'each', 71, 24], ['Ginger beer 330 ml', 'each', 9, 24]],
  grill: [['Burger buns', 'each', 64, 40], ['Beef patties', 'each', 96, 50], ['Cheddar', 'g', 1800, 2000], ['Chicken wings', 'g', 14500, 6000], ['Chips', 'g', 21000, 8000], ['Cabbage', 'g', 5200, 2000], ['Ginger beer 330 ml', 'each', 9, 24], ['Cola 330 ml', 'each', 71, 24]],
  kota: [['White loaves', 'each', 38, 15], ['Russians', 'each', 85, 30], ['Chips', 'g', 26000, 10000], ['Atchar', 'g', 2100, 2500], ['Eggs', 'each', 90, 30], ['Mutton curry', 'g', 7200, 3000]],
} as const;
const id = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const menuOf = (k: SampleId): Menu => { const ms = samples[k].meals; return [...new Set(ms.map((x) => x.section))].map((c) => ({ id: id(c), name: c, items: ms.filter((x) => x.section === c).map((x) => ({ id: x.name, name: x.name, description: x.text, priceCents: x.cents, imageId: `${x.photo}.webp`, available: true, groups: x.choices.map(([name, min, max, o]) => ({ id: `${x.name}-${name}`, name, min, max, options: o.map(([n, p]) => ({ id: `${x.name}-${n}`, name: n, priceCents: p, available: true })) })) })) })); };
const stockFor = (k: SampleId) => shelf[k].map(([name, unit, qty, lowAt]): Stock => ({ id: name, name, unit, qty, lowAt, last: '' }));
const recipeFor = (k: SampleId) => samples[k].meals.flatMap((x) => (uses[x.name] ?? []).map(([item, qty]) => ({ id: `${x.name}|${item}`, meal: x.name, item, qty })));

export type Client = { name: string; kind: string; look: Look; address: string; phone: string; logo: string };
/** An order placed on the practice website, followed until it is handed over. */
export type Placed = { id: string; number: string; status: 'RECEIVED' | 'ACCEPTED' | 'READY' | 'ON_THE_ROAD' | 'COMPLETED' | 'DECLINED'; type: 'DELIVERY' | 'COLLECTION'; to: string; total: string; lines: { text: string; price: string }[]; times: Record<string, string> };

export type Stock = { id: string; name: string; unit: string; qty: number; lowAt: number; last: string };
type Shift = { who: string; float: number; cash: number; card: number; sales: number };
export const s = {
  menu: menuOf('grill'),
  stock: stockFor('grill'),
  recipe: recipeFor('grill'),
  people: ([['Owner', 'OWNER', 'owner@halfpast.example', false, true], ['Manager', 'MANAGER', 'manager@halfpast.example', false, false], ['Kitchen', 'KITCHEN', 'kitchen@halfpast.example', false, false], ['Lindiwe', 'CASHIER', null, true, false], ['Sibusiso', 'CASHIER', null, true, false], ['Driver', 'DRIVER', 'driver@halfpast.example', false, false]] as const).map(([name, role, email, pin, you]): PersonRow => ({ id: name, name, role, email, pin, you, active: true })),
  pins: { Lindiwe: '2580', Sibusiso: '1470' } as Record<string, string>,
  shift: null as Shift | null, shifts: {} as Record<string, Shift>,
  next: 404, seen: {} as Record<string, { number: number; totalCents: number; changeCents: number }>,
  orders: [
    { id: 'a', number: '0401', status: 'ACCEPTED', type: 'COLLECTION', till: true, table: 'Table 2', how: 'by card', name: 'Walk-in', phone: '', address: '', notes: '', total: 'R137', due: '', paid: '', waited: 6, lines: [{ id: '1', text: '1 Double smash', extra: 'Beef, Bacon' }] },
    { id: 'b', number: '0402', status: 'RECEIVED', type: 'DELIVERY', till: false, table: '', how: 'online', name: 'Naledi', phone: '000 000 0000', address: '1 Example Road, Northside', notes: 'Please ring the bell', total: 'R303', due: '', paid: '', waited: 2, lines: [{ id: '1', text: '1 Wings for the table', extra: 'Peri-peri, Smoky barbecue' }] },
    { id: 'c', number: '0403', status: 'RECEIVED', type: 'COLLECTION', till: false, table: '', how: 'online', name: 'Kabelo', phone: '000 000 0000', address: '', notes: '', total: 'R151', due: '', paid: '', waited: 1, lines: [{ id: '1', text: '1 Single smash', extra: 'Chicken, No pickles' }, { id: '2', text: '1 Loaded fries', extra: '' }] },
  ] as BoardOrder[],
  mine: [
    { id: 'grill', name: 'Halfpast Grill', host: '', state: 'ACTIVE', paused: false, orders: 14, cents: 412300, till: 6, waiting: 3, low: 2, meals: 8, here: true },
    { id: 'harbour', name: 'Halfpast Harbour', host: '', state: 'ACTIVE', paused: false, orders: 11, cents: 298700, till: 4, waiting: 2, low: 1, meals: 8, here: false },
  ] as KitchenCard[],
  all: ([['Mama Zodwa Kitchen', 'Home kitchen', 'one', 'PENDING', 'mamazodwa', 'Zodwa', null, 0, 0, 0, 1], ['Halfpast Grill', 'Takeaway', 'few', 'ACTIVE', 'halfpast', 'Owner', null, 9421300, 368, 8, 6], ['Halfpast Harbour', 'Takeaway', 'few', 'ACTIVE', 'halfpast-harbour', 'Owner', null, 8406100, 349, 8, 7], ['Bafo Kota', 'Kota or street food', 'one', 'ACTIVE', 'bafokota', 'Owner', 9, 7226700, 358, 5, 7]] as const).map(([name, kind, plan, state, slug, owner, trial, cents, orders, meals, people]): KitchenLine => ({ id: slug, name, kind, plan, state, owner, trial, stage: trial ? 'ok' : 'none', due: '', stops: '', cents, orders, meals, people, site: `https://${slug}.example.co.za`, address: 'Demo Town', phone: '000 000 0000', email: `hello@${slug}.example`, joined: 'today', last: orders ? 'today' : '' })),
  client: null as Client | null, placed: null as Placed | null, paused: false, at: '', jump: '',
  joined: '',
  say: '',
};
export const zones = [{ id: 'near', name: 'Around the corner', feeCents: 1500, minutes: 10 }, { id: 'town', name: 'Town centre', feeCents: 2500, minutes: 15 }, { id: 'far', name: 'Across town', feeCents: 3500, minutes: 25 }];
let v = 0;
const subs = new Set<() => void>();
export const changed = () => { v++; subs.forEach((f) => f()); };
export const useStore = () => { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => v); return s; };
export const stockOf = (id: string) => s.stock.find((x) => x.id === id)!;
export const makes = (meal: string) => { const r = s.recipe.filter((x) => x.meal === meal && stockOf(x.item)); return r.length ? Math.max(0, Math.min(...r.map((x) => Math.floor(stockOf(x.item).qty / x.qty)))) : null; };
export const liveMenu = (): Menu => s.menu.map((c) => ({ ...c, items: c.items.map((i) => ({ ...i, available: i.available && makes(i.id) !== 0 })) }));

/** Turns the practice kitchen into this client's kitchen: their name, menu, orders and team. */
export function dress(c: Client | null) {
  s.client = c; s.placed = null; s.shift = null; s.shifts = {}; s.paused = false;
  const k = sampleFor(c?.kind ?? '');
  s.menu = menuOf(k); s.stock = stockFor(k); s.recipe = recipeFor(k);
  if (k === 'chicken') s.orders = s.orders.map((o, i) => ({ ...o, ...([{ total: 'R79', lines: [{ id: '1', text: '1 Chicken and chips', extra: 'Hot, Ginger beer 330 ml' }] }, { total: 'R244', lines: [{ id: '1', text: '1 Family tray', extra: 'Original' }] }, { total: 'R160', lines: [{ id: '1', text: '1 Six hot wings', extra: 'Extra hot' }, { id: '2', text: '1 Chicken curry and rice', extra: 'Medium' }] }][i] ?? {}) }));
  if (k === 'kota') s.orders = s.orders.map((o, i) => ({ ...o, ...([{ total: 'R84', lines: [{ id: '1', text: '1 The Full House', extra: 'Hot, Fried egg' }] }, { total: 'R175', lines: [{ id: '1', text: '1 The Family Loaf', extra: 'Mild' }] }, { total: 'R155', lines: [{ id: '1', text: '1 Mutton bunny', extra: 'Proper Durban hot' }, { id: '2', text: '1 Russian and chips', extra: '' }] }][i] ?? {}) }));
  if (c) { const mail = `${id(c.name)}.example`; s.people = s.people.map((p) => ({ ...p, email: p.email && `${p.email.split('@')[0]}@${mail}` })); }
  changed();
}
