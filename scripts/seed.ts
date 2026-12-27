// Two made-up restaurants with a month of made-up orders, to prove the platform and show the graphs.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { hashPassword, token } from '@/lib/crypto';
import { local, instant } from '@/lib/hours';
import { orderTotals, priceLine } from '@/lib/pricing';
import type { Prisma } from '@/generated/prisma/client';
import { owner as db } from './owner';

if (process.env.DEMO_MODE !== '1') throw new Error('Seeding is only allowed with DEMO_MODE=1');

type Group = [name: string, min: number, max: number, options: [string, number][]];
type SavedMeal = Prisma.MenuItemGetPayload<{ include: { groups: { include: { options: true } } } }>;
type Meal = { cat: string; name: string; desc: string; price: number; photo?: string; groups?: Group[]; weight?: number };
const heat = (...o: string[]): Group => ['Heat', 1, 1, o.map((x) => [x, 0])];
const drink: Group = ['Add a drink', 0, 2, [['Cola 330 ml', 2200], ['Ginger beer 330 ml', 2400], ['Still water 500 ml', 1600]]];
const burger: Group[] = [
  ['Patty', 1, 1, [['Beef', 0], ['Chicken', 0], ['Plant-based', 1800]]],
  ['Toppings', 0, 5, [['Extra cheddar', 1200], ['Bacon', 2200], ['Fried egg', 1000], ['Jalapeños', 900], ['Grilled onion', 700]]],
  ['Leave out', 0, 3, [['No pickles', 0], ['No sauce', 0], ['No lettuce', 0]]],
  drink,
];
const kota: Group[] = [heat('Mild', 'Hot', 'Eish'), ['Add more', 0, 5, [['Cheese', 800], ['Fried egg', 900], ['Extra russian', 1800], ['Extra atchar', 500], ['Polony', 700]]], drink];

const shops: { slug: string; name: string; theme: string; hero: [string, string, string]; logo: string; promo: [string, string, string, string]; zones: [string, number, number][]; email: string; meals: Meal[] }[] = [
  {
    slug: 'halfpast', name: 'Halfpast Grill', theme: 'docket', email: 'hello@halfpast.example',
    hero: ['Smashed when you order', 'Smash burgers and flame-grilled wings, cooked the moment your order hits the kitchen.', 'hero-grill.jpg'],
    logo: 'logo-halfpast.svg', promo: ['Wings for the table', 'Twenty-four flame-grilled wings in two flavours. Bring serviettes.', 'promo-wings.jpg', 'Wings for the table'],
    zones: [['Town centre', 2500, 15], ['Northside', 3500, 25], ['Harbour', 4500, 35]],
    meals: [
      { cat: 'Burgers', name: 'Double smash', desc: 'Two patties, cheddar, pickles and house sauce.', price: 11500, photo: 'burger.jpg', groups: burger, weight: 6 },
      { cat: 'Burgers', name: 'Single smash', desc: 'One patty, cheddar, pickles and house sauce.', price: 7900, photo: 'single.jpg', groups: burger, weight: 4 },
      { cat: 'Wings', name: 'Peri-peri wings', desc: 'Eight wings, flame-grilled and sticky.', price: 9800, photo: 'wings.jpg', groups: [heat('Mild', 'Hot', 'Extra hot'), drink], weight: 5 },
      { cat: 'Wings', name: 'Wings for the table', desc: 'Twenty-four wings, up to two flavours.', price: 26500, photo: 'platter.jpg', groups: [['Flavours', 1, 2, [['Peri-peri', 0], ['Lemon and herb', 0], ['Smoky barbecue', 0]]]], weight: 1 },
      { cat: 'Sides', name: 'Loaded fries', desc: 'Skin-on chips, cheddar, bacon and spring onion.', price: 7200, photo: 'fries.jpg', weight: 4 },
      { cat: 'Sides', name: 'Slaw', desc: 'Crunchy cabbage, carrot and lemon mayo.', price: 3200, photo: 'slaw.jpg', weight: 1 },
      { cat: 'Drinks', name: 'Ginger beer', desc: 'Cloudy and fiery, 330 ml.', price: 2400, photo: 'ginger.jpg', weight: 2 },
      { cat: 'Drinks', name: 'Cola', desc: 'Ice cold, 330 ml.', price: 2200, photo: 'cola.jpg', weight: 2 },
    ],
  },
  {
    slug: 'bafokota', name: 'Bafo Kota', theme: 'wall', email: 'hello@bafokota.example',
    hero: ['Kota', 'Quarter loaf, slap chips, russian, egg, atchar. Built the way you say it.', 'kota-cut.webp'],
    logo: 'logo-bafo.svg', promo: ['Grab it with both hands', 'The Full House: chips, russian, cheese, egg and atchar in a quarter loaf.', 'promo-kota.jpg', 'The Full House'],
    zones: [['Around the corner', 1500, 10], ['Across town', 3000, 25]],
    meals: [
      { cat: 'Kotas', name: 'The Starter', desc: 'Chips, polony and atchar.', price: 4500, photo: 'starter.jpg', groups: kota, weight: 4 },
      { cat: 'Kotas', name: 'The Full House', desc: 'Chips, russian, cheese, egg and atchar.', price: 7500, photo: 'kota.jpg', groups: kota, weight: 6 },
      { cat: 'Kotas', name: 'The Family Loaf', desc: 'A whole loaf, four fillings, for sharing.', price: 16000, photo: 'family.jpg', groups: kota, weight: 1 },
      { cat: 'Bunny chow', name: 'Mutton bunny', desc: 'Mutton curry in a quarter loaf.', price: 9500, photo: 'bunny.jpg', groups: [heat('Mild', 'Proper Durban hot')], weight: 4 },
      { cat: 'Chips', name: 'Russian and chips', desc: 'Big portion, vinegar, atchar on the side.', price: 6000, photo: 'chips.jpg', groups: [drink], weight: 4 },
    ],
  },
];

// Ingredients: name, unit, in stock, warn at. Grams and millilitres are whole units.
type Shelf = { stock: [string, 'each' | 'g' | 'ml', number, number][]; recipe: Record<string, [string, number][]> };
const shelves: Record<string, Shelf> = {
  grill: {
    stock: [['Burger buns', 'each', 64, 40], ['Beef patties', 'each', 96, 50], ['Cheddar', 'g', 1800, 2000], ['Chicken wings', 'g', 14500, 6000], ['Chips', 'g', 21000, 8000], ['Cabbage', 'g', 5200, 2000], ['Ginger beer 330 ml', 'each', 9, 24], ['Cola 330 ml', 'each', 71, 24]],
    recipe: { 'Double smash': [['Burger buns', 1], ['Beef patties', 2], ['Cheddar', 40]], 'Single smash': [['Burger buns', 1], ['Beef patties', 1], ['Cheddar', 20]], 'Peri-peri wings': [['Chicken wings', 450]], 'Wings for the table': [['Chicken wings', 1350]], 'Loaded fries': [['Chips', 350], ['Cheddar', 60]], Slaw: [['Cabbage', 180]], 'Ginger beer': [['Ginger beer 330 ml', 1]], Cola: [['Cola 330 ml', 1]] },
  },
  kota: {
    stock: [['White loaves', 'each', 38, 15], ['Russians', 'each', 85, 30], ['Chips', 'g', 26000, 10000], ['Atchar', 'g', 2100, 2500], ['Eggs', 'each', 90, 30], ['Mutton curry', 'g', 7200, 3000]],
    recipe: { 'The Starter': [['Chips', 200], ['Atchar', 40]], 'The Full House': [['Chips', 200], ['Russians', 1], ['Eggs', 1], ['Atchar', 40]], 'The Family Loaf': [['White loaves', 1], ['Chips', 700], ['Russians', 3], ['Atchar', 120]], 'Mutton bunny': [['Mutton curry', 300]], 'Russian and chips': [['Chips', 400], ['Russians', 2], ['Atchar', 40]] },
  },
};
// A second branch with the same owner, to show several kitchens on one screen.
shops.push({ ...shops[0]!, slug: 'halfpast-harbour', name: 'Halfpast Harbour', email: 'harbour@halfpast.example' });
const groupId = 'demo-halfpast';

// A fixed sequence, so every seed gives the same demo.
let s = 7;
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]!;
const people = ['Sipho', 'Lerato', 'Ayesha', 'Thabo', 'Johan', 'Naledi', 'Priya', 'Zanele', 'Craig', 'Nomsa', 'Kabelo', 'Fatima', 'Anele', 'Riaan', 'Busi', 'Yusuf'];

const password = await hashPassword('demo-kitchen-2026');
const pins = [await hashPassword('2580'), await hashPassword('1470')];
const photos = async (tenantId: string, file: string) => {
  const src = readFileSync(new URL(`./photos/${file}`, import.meta.url));
  const { data, info } = await sharp(src).resize({ width: file.startsWith('hero') ? 2000 : file.startsWith('logo') ? 192 : file.startsWith('promo') ? 1260 : 900, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  return (await db.asset.create({ data: { tenantId, mime: 'image/webp', bytes: new Uint8Array(data), width: info.width, height: info.height } })).id;
};

for (const shop of shops) {
  const t = await db.tenant.create({
    data: { slug: shop.slug, name: shop.name, theme: shop.theme, heroTitle: shop.hero[0], heroText: shop.hero[1], address: '12 Example Street, Demo Town', phone: '000 000 0000', email: shop.email, minOrderCents: 4000, kind: shop.theme === 'wall' ? 'Kota or street food' : 'Takeaway', ...(shop.slug.startsWith('halfpast') ? { groupId, plan: 'few' } : { trialEndsAt: new Date(Date.now() + 9 * 86_400_000) }) },
  });
  const tenantId = t.id;
  await db.domain.create({ data: { host: `${shop.slug}.localhost`, tenantId } });
  await db.tenantSecret.create({ data: { tenantId } });
  const files = new Map<string, string>();
  for (const f of new Set([shop.hero[2], shop.logo, shop.promo[2], ...shop.meals.flatMap((m) => m.photo ?? [])])) files.set(f, await photos(tenantId, f));
  await db.tenant.update({ where: { id: tenantId }, data: { heroImageId: files.get(shop.hero[2])!, logoImageId: files.get(shop.logo)!, promoTitle: shop.promo[0], promoText: shop.promo[1], promoImageId: files.get(shop.promo[2])! } });
  // Open around the clock so the demo works whenever you try it. Change it under Hours.
  await db.openingHours.createMany({ data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ tenantId, weekday, opens: 0, closes: 1440 })) });
  await db.deliveryZone.createMany({ data: shop.zones.map(([name, feeCents, minutes]) => ({ tenantId, name, feeCents, minutes })) });
  for (const [who, role] of [['owner', 'OWNER'], ['manager', 'MANAGER'], ['kitchen', 'KITCHEN'], ['till', 'CASHIER'], ['driver', 'DRIVER']] as const)
    await db.staffUser.create({ data: { tenantId, email: who === 'owner' && groupId && shop.slug.startsWith('halfpast') ? 'owner@halfpast.example' : `${who}@${shop.slug}.example`, name: who[0]!.toUpperCase() + who.slice(1), role, passwordHash: password } });
  const cashiers = [];
  for (const [name, pinHash] of [['Lindiwe', pins[0]], ['Sibusiso', pins[1]]] as const) cashiers.push(await db.staffUser.create({ data: { tenantId, name, role: 'CASHIER', pinHash } }));
  await db.voucher.createMany({
    data: [
      { tenantId, code: 'FIRST50', kind: 'AMOUNT', value: 5000, minSpendCents: 15000 },
      { tenantId, code: 'FRIDAY10', kind: 'PERCENT', value: 10, oncePerPerson: false },
    ],
  });
  const cats = [...new Set(shop.meals.map((m) => m.cat))];
  const catId = new Map<string, string>();
  for (const [sort, name] of cats.entries()) catId.set(name, (await db.category.create({ data: { tenantId, name, sort } })).id);
  const menu: SavedMeal[] = [];
  for (const [sort, m] of shop.meals.entries()) {
    const item = await db.menuItem.create({
      data: {
        tenantId, categoryId: catId.get(m.cat)!, name: m.name, description: m.desc, priceCents: m.price, sort, imageId: m.photo ? files.get(m.photo)! : null,
        groups: { create: (m.groups ?? []).map(([name, min, max, options], i) => ({ tenantId, name, min, max, sort: i, options: { create: options.map(([n, priceCents], j) => ({ tenantId, name: n, priceCents, sort: j })) } })) },
      },
      include: { groups: { include: { options: true } } },
    });
    for (let i = 0; i < (m.weight ?? 1); i++) menu.push(item);
    if (m.name === shop.promo[3]) await db.tenant.update({ where: { id: tenantId }, data: { promoItemId: item.id } });
  }
  const shelf = shelves[shop.theme === 'wall' ? 'kota' : 'grill']!;
  const stockId = new Map<string, string>();
  for (const [name, unit, qty, lowAt] of shelf.stock) stockId.set(name, (await db.stockItem.create({ data: { tenantId, name, unit, qty, lowAt, moves: { create: { tenantId, delta: qty, reason: 'Counted', byName: 'Kitchen' } } } })).id);
  for (const m of new Set(menu)) for (const [name, qty] of shelf.recipe[m.name] ?? []) await db.recipeLine.create({ data: { tenantId, menuItemId: m.id, stockItemId: stockId.get(name)!, qty } });
  const customers = [];
  for (const p of people) customers.push(await db.customer.create({ data: { tenantId, name: p, email: `${p.toLowerCase()}@example.com`, phone: '+27000000000' } }));

  let number = 1;
  const now = new Date();
  const today = local(now);
  for (let back = 34; back >= 0; back--) {
    const day = local(new Date(now.getTime() - back * 86_400_000));
    const busy = [1, 0.6, 0.65, 0.8, 0.8, 1.5, 1.7][day.weekday]!;
    const count = Math.round((9 + rnd() * 5) * busy);
    const minutes = Array.from({ length: count }, () => Math.round(rnd() < 0.35 ? 690 + rnd() * 150 : 1020 + rnd() * 210)).sort((a, b) => a - b);
    for (const m of minutes) {
      if (back === 0 && m > today.minutes - 60) continue;
      const at = instant(day.date, m);
      const c = pick(customers);
      const zone = rnd() < 0.6 ? pick(shop.zones) : null;
      const till = !zone && rnd() < 0.7 ? (rnd() < 0.55 ? 'cash' : 'card') : null;
      const lines = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => {
        const item = pick(menu);
        const optionIds = item.groups.flatMap((g) => (g.min ? [g.options[Math.floor(rnd() * g.options.length)]!.id] : rnd() < 0.3 ? [g.options[0]!.id] : []));
        const qty = rnd() < 0.2 ? 2 : 1;
        return { item, optionIds, qty, ...priceLine(item, optionIds, qty) };
      });
      const subtotalCents = lines.reduce((a, l) => a + l.lineCents, 0);
      const { pointsRedeemed: _none, ...totals } = orderTotals({ subtotalCents, voucher: null, points: 0, pointValueCents: 5, deliveryCents: zone?.[1] ?? 0, vatRateBp: 1500 });
      const o = await db.order.create({
        data: {
          tenantId, number: number++, token: token(), ...(till ? { channel: 'TILL' as const, takenBy: pick(['Lindiwe', 'Sibusiso']), tableName: rnd() < 0.4 ? `Table ${1 + Math.floor(rnd() * 12)}` : '' } : { customerId: c.id }), status: 'COMPLETED', type: zone ? 'DELIVERY' : 'COLLECTION', name: c.name, phone: till ? '' : c.phone, email: till ? '' : c.email,
          address: zone ? '1 Example Road' : '', zoneName: zone?.[0] ?? '', subtotalCents, deliveryCents: zone?.[1] ?? 0, ...totals, createdAt: at, updatedAt: at, paidAt: at,
          items: { create: lines.map((l) => ({ tenantId, menuItemId: l.item.id, name: l.item.name, qty: l.qty, unitCents: l.unitCents, lineCents: l.lineCents, optionIds: l.optionIds, options: l.options })) },
          payment: { create: { tenantId, reference: `seed-${token(9)}`, provider: till ?? 'demo', amountCents: totals.totalCents, status: 'PAID' } },
        },
      });
      if (!till) await db.loyaltyEntry.create({ data: { tenantId, customerId: c.id, orderId: o.id, points: totals.pointsEarned, reason: 'Earned on an order', createdAt: at } });
    }
  }
  for (const [i, off] of [0, -2000, 0, 1050].entries()) {
    const closedAt = instant(local(new Date(now.getTime() - (i + 1) * 86_400_000)).date, 1300);
    const expectedCents = 50000 + 100 * Math.round(900 + rnd() * 1800);
    await db.shift.create({ data: { tenantId, staffId: cashiers[i % 2]!.id, floatCents: 50000, openedAt: new Date(closedAt.getTime() - 9 * 3_600_000), closedAt, expectedCents, countedCents: expectedCents + off, cardCents: 100 * Math.round(700 + rnd() * 1500) } });
  }
  await db.tenant.update({ where: { id: tenantId }, data: { nextOrder: number } });
  console.log(`${shop.name}: http://${shop.slug}.localhost:3000  (staff: owner@${shop.slug}.example, password demo-kitchen-2026), ${number - 1} past orders`);
}
// One kitchen waiting for LiboTech, and the LiboTech sign-in for the control page.
const wait = await db.tenant.create({ data: { slug: 'mamazodwa', name: 'Mama Zodwa Kitchen', kind: 'Home kitchen', state: 'PENDING', theme: 'wall', heroTitle: 'Mama Zodwa Kitchen', heroText: 'Order online for delivery or collection.', address: 'Demo Section, Demo Town', phone: '000 000 0001', email: 'zodwa@mamazodwa.example' } });
await db.domain.create({ data: { host: 'mamazodwa.localhost', tenantId: wait.id } });
await db.tenantSecret.create({ data: { tenantId: wait.id } });
await db.staffUser.create({ data: { tenantId: wait.id, email: 'zodwa@mamazodwa.example', name: 'Zodwa', role: 'OWNER', passwordHash: password } });
await db.platformAdmin.create({ data: { email: 'control@libotech.example', name: 'LiboTech', passwordHash: password } });
console.log('LiboTech: http://kitchens.localhost:3000  (control page: control@libotech.example, same password). Till PINs: Lindiwe 2580, Sibusiso 1470');
await db.$disconnect();
