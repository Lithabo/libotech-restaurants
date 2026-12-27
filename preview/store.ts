// Practice data for the clickable preview. Prices, change and stock use the same rules as the real app.
import { useSyncExternalStore } from 'react';
import type { BoardOrder } from '@/app/admin/(desk)/board';
import type { KitchenCard } from '@/app/admin/(desk)/kitchens/view';
import type { PersonRow } from '@/app/admin/(desk)/people/view';
import type { KitchenLine } from '@/app/libotech/control/view';
import type { Menu } from '@/lib/menu';
import { orderNo, rand } from '@/lib/format';

type G = [string, number, number, [string, number][]];
const drink: G = ['Add a drink', 0, 2, [['Cola 330 ml', 2200], ['Ginger beer 330 ml', 2400]]];
const burger: G[] = [['Patty', 1, 1, [['Beef', 0], ['Chicken', 0], ['Plant-based', 1800]]], ['Toppings', 0, 4, [['Extra cheddar', 1200], ['Bacon', 2200], ['Fried egg', 1000], ['Jalapeños', 900]]], ['Leave out', 0, 2, [['No pickles', 0], ['No sauce', 0]]], drink];
const meals: [string, string, string, number, string, G[]][] = [
  ['Burgers', 'Double smash', 'Two patties, cheddar, pickles and house sauce.', 11500, 'burger', burger], ['Burgers', 'Single smash', 'One patty, cheddar, pickles and house sauce.', 7900, 'single', burger],
  ['Wings', 'Peri-peri wings', 'Eight wings, flame-grilled and sticky.', 9800, 'wings', [['Heat', 1, 1, [['Mild', 0], ['Hot', 0], ['Extra hot', 0]]], drink]], ['Wings', 'Wings for the table', 'Twenty-four wings, up to two flavours.', 26500, 'platter', [['Flavours', 1, 2, [['Peri-peri', 0], ['Lemon and herb', 0], ['Smoky barbecue', 0]]]]],
  ['Sides', 'Loaded fries', 'Skin-on chips, cheddar, bacon and spring onion.', 7200, 'fries', []], ['Sides', 'Slaw', 'Crunchy cabbage, carrot and lemon mayo.', 3200, 'slaw', []], ['Drinks', 'Ginger beer', 'Cloudy and fiery, 330 ml.', 2400, 'ginger', []], ['Drinks', 'Cola', 'Ice cold, 330 ml.', 2200, 'cola', []],
];
const uses: Record<string, [string, number][]> = { 'Double smash': [['Burger buns', 1], ['Beef patties', 2], ['Cheddar', 40]], 'Single smash': [['Burger buns', 1], ['Beef patties', 1], ['Cheddar', 20]], 'Peri-peri wings': [['Chicken wings', 450]], 'Wings for the table': [['Chicken wings', 1350]], 'Loaded fries': [['Chips', 350], ['Cheddar', 60]], Slaw: [['Cabbage', 180]], 'Ginger beer': [['Ginger beer 330 ml', 1]], Cola: [['Cola 330 ml', 1]] };

export type Stock = { id: string; name: string; unit: string; qty: number; lowAt: number; last: string };
type Shift = { who: string; float: number; cash: number; card: number; sales: number };
const pre = { cash: 0, paid: 0 };
export const s = {
  menu: [...new Set(meals.map((m) => m[0]))].map((c) => ({ id: c, name: c, items: meals.filter((m) => m[0] === c).map((m) => ({ id: m[1], name: m[1], description: m[2], priceCents: m[3], imageId: `${m[4]}.webp`, available: true, groups: m[5].map(([name, min, max, o]) => ({ id: `${m[1]}-${name}`, name, min, max, options: o.map(([n, p]) => ({ id: `${m[1]}-${n}`, name: n, priceCents: p, available: true })) })) })) })) as Menu,
  stock: ([['Burger buns', 'each', 64, 40], ['Beef patties', 'each', 96, 50], ['Cheddar', 'g', 1800, 2000], ['Chicken wings', 'g', 14500, 6000], ['Chips', 'g', 21000, 8000], ['Cabbage', 'g', 5200, 2000], ['Ginger beer 330 ml', 'each', 9, 24], ['Cola 330 ml', 'each', 71, 24]] as const).map(([name, unit, qty, lowAt]): Stock => ({ id: name, name, unit, qty, lowAt, last: '' })),
  recipe: Object.entries(uses).flatMap(([meal, xs]) => xs.map(([item, qty]) => ({ id: `${meal}|${item}`, meal, item, qty }))),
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
  all: ([['Mama Zodwa Kitchen', 'Home kitchen', 'one', 'PENDING', 'mamazodwa', 'Zodwa', null, 0, 0, 0, 1], ['Halfpast Grill', 'Takeaway', 'few', 'ACTIVE', 'halfpast', 'Owner', null, 9421300, 368, 8, 6], ['Halfpast Harbour', 'Takeaway', 'few', 'ACTIVE', 'halfpast-harbour', 'Owner', null, 8406100, 349, 8, 7], ['Bafo Kota', 'Kota or street food', 'one', 'ACTIVE', 'bafokota', 'Owner', 9, 7226700, 358, 5, 7]] as const).map(([name, kind, plan, state, slug, owner, trial, cents, orders, meals, people]): KitchenLine => ({ id: slug, name, kind, plan, state, owner, trial, cents, orders, meals, people, site: `https://${slug}.example.co.za`, address: 'Demo Town', phone: '000 000 0000', email: `hello@${slug}.example`, joined: 'today', last: orders ? 'today' : '' })),
  joined: '',
  say: '',
};
void pre; void orderNo; void rand;
let v = 0;
const subs = new Set<() => void>();
export const changed = () => { v++; subs.forEach((f) => f()); };
export const useStore = () => { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => v); return s; };
export const stockOf = (id: string) => s.stock.find((x) => x.id === id)!;
export const makes = (meal: string) => { const r = s.recipe.filter((x) => x.meal === meal && stockOf(x.item)); return r.length ? Math.max(0, Math.min(...r.map((x) => Math.floor(stockOf(x.item).qty / x.qty)))) : null; };
export const liveMenu = (): Menu => s.menu.map((c) => ({ ...c, items: c.items.map((i) => ({ ...i, available: i.available && makes(i.id) !== 0 })) }));
