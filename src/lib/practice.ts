import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import { hashPassword, token } from './crypto';
import { withTenant, type Tx } from './db';
import { instant, local } from './hours';
import { menuInclude } from './orders';
import { orderTotals, priceLine } from './pricing';
import { isLook, type Look } from './samples';
import { fillStarter } from './starter';

/**
 * LiboTech's own practice kitchen, for showing people what a working day looks like. Every order in it is made up.
 * Nothing here runs for any other kitchen. No order carries an email address or asks for WhatsApp, so no message is ever sent.
 */
export const isPractice = (t: { slug: string }) => t.slug === 'test-kitchen';

const MIN = 60_000, DAY = 1440 * MIN, HISTORY = 34;
/** Orders an hour through the day: a lunch rush, a bigger supper rush. */
const rush = [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 2, 4, 6, 6, 4, 2, 3, 5, 7, 6, 4, 2, 1, 0];
const weekday = [1.05, 0.8, 0.8, 0.9, 1, 1.4, 1.5];
/** An order still on the board after this long counts as done, so tomorrow never starts with today's orders. */
const LONGEST = 55;
const people = ['Sipho', 'Lerato', 'Ayesha', 'Johan', 'Naledi', 'Priya', 'Zanele', 'Craig', 'Nomsa', 'Kabelo', 'Fatima', 'Anele', 'Riaan', 'Busi', 'Yusuf', 'Refilwe', 'Bongani', 'Megan'];
const surnames = ['Mokoena', 'Dlamini', 'Naidoo', 'Botha', 'Khumalo', 'Adams', 'Molefe', 'Pillay'];
const streets = ['12 Acacia Road', '4 Protea Street', '27 Station Road', '9 Marula Avenue', '31 Church Street', '18 Jacaranda Lane'];
const loved: Record<string, number> = { 'Chicken and chips': 9, 'Three piece box': 7, 'Chicken and rice': 6, 'Six hot wings': 5, 'Hot chips': 4, 'Chicken curry and rice': 4, 'Chicken and salad': 3, 'Family tray': 2 };
const shelf: [name: string, unit: string, qty: number, lowAt: number][] = [['Chicken pieces', 'each', 186, 60], ['Chicken wings', 'each', 74, 90], ['Chips', 'g', 24500, 8000], ['Rice', 'g', 9200, 4000], ['Chicken curry', 'g', 6400, 3000], ['Mutton curry', 'g', 2100, 2500], ['Cabbage', 'g', 5200, 2000], ['Takeaway boxes', 'each', 240, 100], ['Cola 330 ml', 'each', 71, 24], ['Ginger beer 330 ml', 'each', 9, 24]];
const recipes: Record<string, [string, number][]> = {
  'Chicken and chips': [['Chicken pieces', 2], ['Chips', 300], ['Takeaway boxes', 1]], 'Chicken and rice': [['Chicken pieces', 2], ['Rice', 180], ['Takeaway boxes', 1]], 'Chicken and salad': [['Chicken pieces', 2], ['Cabbage', 80], ['Takeaway boxes', 1]],
  'Three piece box': [['Chicken pieces', 3], ['Chips', 350], ['Takeaway boxes', 1]], 'Family tray': [['Chicken pieces', 8], ['Chips', 900], ['Cabbage', 250]], 'Six hot wings': [['Chicken wings', 6], ['Takeaway boxes', 1]], 'Twelve hot wings': [['Chicken wings', 12], ['Takeaway boxes', 1]],
  'Chicken curry and rice': [['Chicken curry', 300], ['Rice', 180], ['Takeaway boxes', 1]], 'Mutton curry and rice': [['Mutton curry', 300], ['Rice', 180], ['Takeaway boxes', 1]], 'Hot chips': [['Chips', 350]], Slaw: [['Cabbage', 180]], Cola: [['Cola 330 ml', 1]], 'Ginger beer': [['Ginger beer 330 ml', 1]],
};
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]!;

type Fill = { id: string; kind: string; theme: string };

/** One visitor at a time: a second one finds the lock taken and leaves the work to the first. */
const alone = (id: string, fn: (tx: Tx) => Promise<boolean>) => withTenant(id, async (tx) => {
  const [lock] = await tx.$queryRaw<{ ok: boolean }[]>`SELECT pg_try_advisory_xact_lock(hashtext(${`practice-${id}`})) AS ok`;
  return lock!.ok ? fn(tx) : false;
});

async function furnish(tx: Tx, t: Fill) {
  const tenantId = t.id;
  if (!(await tx.menuItem.count({ where: { archived: false } }))) await fillStarter(tx, tenantId, t.kind || 'Chicken takeaway', (isLook(t.theme) ? t.theme : 'crisp') as Look);
  if (!(await tx.openingHours.count())) await tx.openingHours.createMany({ data: weekday.map((_, d) => ({ tenantId, weekday: d, opens: 540, closes: 1320 })) });
  if (!(await tx.stockItem.count())) {
    const ids = new Map(shelf.map(([name]) => [name, randomUUID()]));
    await tx.stockItem.createMany({ data: shelf.map(([name, unit, qty, lowAt]) => ({ id: ids.get(name)!, tenantId, name, unit, qty, lowAt })) });
    await tx.stockMove.createMany({ data: shelf.map(([name, , qty]) => ({ tenantId, stockItemId: ids.get(name)!, delta: qty, reason: 'Counted', byName: 'Lindiwe' })) });
    const meals = await tx.menuItem.findMany({ where: { archived: false }, select: { id: true, name: true } });
    await tx.recipeLine.createMany({ data: meals.flatMap((m) => (recipes[m.name] ?? []).map(([name, qty]) => ({ tenantId, menuItemId: m.id, stockItemId: ids.get(name)!, qty }))) });
  }
  if (!(await tx.staffUser.count({ where: { role: { not: 'OWNER' } } }))) {
    const pinHash = await hashPassword('2580');
    const staff = await tx.staffUser.createManyAndReturn({ data: [
      { tenantId, name: 'Lindiwe', role: 'CASHIER' as const, pinHash }, { tenantId, name: 'Sibusiso', role: 'CASHIER' as const, pinHash },
      { tenantId, name: 'Mama Joyce', role: 'KITCHEN' as const, email: 'kitchen@example.com' }, { tenantId, name: 'Themba', role: 'DRIVER' as const, email: 'driver@example.com' },
    ] });
    await tx.shift.createMany({ data: [0, -2000, 0, 1050, 0].map((off, i) => {
      const closedAt = instant(local(new Date(Date.now() - (i + 1) * DAY)).date, 1300 + i * 4), expectedCents = 50000 + 100 * Math.round(900 + Math.random() * 1200);
      return { tenantId, staffId: staff[i % 2]!.id, floatCents: 50000, openedAt: new Date(closedAt.getTime() - 9 * 60 * MIN), closedAt, expectedCents, countedCents: expectedCents + off, cardCents: 100 * Math.round(900 + Math.random() * 1500) };
    }) });
  }
  if (!(await tx.customer.count())) await tx.customer.createMany({ data: surnames.flatMap((last) => people.map((first) => `${first} ${last}`)).map((name) => ({ tenantId, name, email: `${name.toLowerCase().replace(' ', '.')}@example.com`, phone: '+27 00 000 0000', marketingOptIn: Math.random() < 0.5 })) });
  if (!(await tx.voucher.count())) await tx.voucher.createMany({ data: [{ tenantId, code: 'FIRST20', kind: 'AMOUNT' as const, value: 2000, minSpendCents: 10000 }, { tenantId, code: 'FRIDAY10', kind: 'PERCENT' as const, value: 10, oncePerPerson: false }] });
}

type Plan = { at: Date; status: 'RECEIVED' | 'ACCEPTED' | 'READY' | 'ON_THE_ROAD' | 'COMPLETED' };

async function sell(tx: Tx, tenantId: string, plan: Plan[]) {
  if (!plan.length) return;
  const menu = await tx.menuItem.findMany({ where: { archived: false, available: true }, include: menuInclude });
  const main = menu.flatMap((m) => Array<typeof m>(loved[m.name] ?? 1).fill(m));
  if (!main.length) return;
  const customers = await tx.customer.findMany({ where: { email: { endsWith: '@example.com' } } }), zones = await tx.deliveryZone.findMany();
  if (!customers.length) return;
  const { nextOrder } = await tx.tenant.update({ where: { id: tenantId }, data: { nextOrder: { increment: plan.length } }, select: { nextOrder: true } });
  const orders: Prisma.OrderCreateManyInput[] = [], items: Prisma.OrderItemCreateManyInput[] = [], payments: Prisma.PaymentCreateManyInput[] = [], points: Prisma.LoyaltyEntryCreateManyInput[] = [];
  for (const [i, { at, status }] of plan.entries()) {
    const id = randomUUID(), c = customers[Math.floor(Math.random() ** 1.3 * customers.length)]!;
    const zone = zones.length && (status === 'ON_THE_ROAD' || Math.random() < 0.45) ? pick(zones) : null;
    const till = !zone && Math.random() < 0.55 ? (Math.random() < 0.5 ? 'cash' : 'card') : null;
    const meals = new Set(Array.from({ length: 1 + Math.floor(Math.random() * 2.6) }, () => pick(main)));
    const lines = [...meals].map((item) => {
      const optionIds = item.groups.flatMap((g) => { const o = g.options.filter((x) => x.available); return !o.length ? [] : g.min ? [pick(o).id] : Math.random() < 0.25 ? [pick(o).id] : []; });
      const qty = Math.random() < 0.18 ? 2 : 1;
      return { item, optionIds, qty, ...priceLine(item, optionIds, qty) };
    });
    const subtotalCents = lines.reduce((a, l) => a + l.lineCents, 0);
    const { pointsRedeemed: _none, ...totals } = orderTotals({ subtotalCents, voucher: null, points: 0, pointValueCents: 5, deliveryCents: zone?.feeCents ?? 0, vatRateBp: 1500 });
    orders.push({
      id, tenantId, number: nextOrder - plan.length + i, token: token(), status, type: zone ? 'DELIVERY' : 'COLLECTION', name: c.name, phone: '', email: '', subtotalCents, deliveryCents: zone?.feeCents ?? 0, ...totals, createdAt: at, updatedAt: at, paidAt: at,
      address: zone ? pick(streets) : '', zoneName: zone?.name ?? '', notes: Math.random() < 0.12 ? pick(['Extra serviettes please', 'Gate code 1234', 'No salt on the chips']) : '',
      ...(till ? { channel: 'TILL' as const, takenBy: pick(['Lindiwe', 'Sibusiso']), tableName: Math.random() < 0.4 ? `Table ${1 + Math.floor(Math.random() * 10)}` : '' } : { customerId: c.id }),
    });
    for (const l of lines) items.push({ tenantId, orderId: id, menuItemId: l.item.id, name: l.item.name, qty: l.qty, unitCents: l.unitCents, lineCents: l.lineCents, optionIds: l.optionIds, options: l.options });
    payments.push({ tenantId, orderId: id, reference: `practice-${token(9)}`, provider: till ?? 'demo', amountCents: totals.totalCents, status: 'PAID' });
    if (!till && status === 'COMPLETED') points.push({ tenantId, customerId: c.id, orderId: id, points: totals.pointsEarned, reason: 'Earned on an order', createdAt: at });
  }
  await tx.order.createMany({ data: orders });
  await tx.orderItem.createMany({ data: items });
  await tx.payment.createMany({ data: payments });
  await tx.loyaltyEntry.createMany({ data: points });
}

/** Finished orders between two moments, following the rush of each day. */
function between(from: number, to: number): Plan[] {
  const out: Plan[] = [];
  for (let h = Math.floor(from / (60 * MIN)); h * 60 * MIN < to; h++) {
    const start = h * 60 * MIN, l = local(new Date(start)), want = rush[Math.floor(l.minutes / 60)]! * weekday[l.weekday]!;
    for (let n = Math.floor(want + Math.random()); n > 0; n--) { const at = start + Math.random() * 60 * MIN; if (at > from && at < to) out.push({ at: new Date(at), status: 'COMPLETED' }); }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

const ages: [number, Plan['status']][] = [[46, 'ON_THE_ROAD'], [31, 'ON_THE_ROAD'], [24, 'READY'], [17, 'READY'], [12, 'ACCEPTED'], [9, 'ACCEPTED'], [5, 'ACCEPTED'], [3, 'RECEIVED'], [1, 'RECEIVED']];

/** Fills the practice kitchen the first time, then keeps it busy: yesterday's orders are finished and new ones come in. */
export async function keepPractising(t: Fill & { slug: string }, now = new Date()) {
  if (!isPractice(t)) return;
  try {
    if (!(await withTenant(t.id, (tx) => tx.order.count())) && !(await alone(t.id, async (tx) => { await furnish(tx, t); return true; }))) return;
    // The month before today is written a week at a time, so no step runs for long.
    const ms = now.getTime();
    for (let more = true, turns = 0; more && turns < 8; turns++) more = await alone(t.id, async (tx) => {
      const last = (await tx.order.aggregate({ _max: { paidAt: true } }))._max.paidAt?.getTime() ?? instant(local(new Date(ms - HISTORY * DAY)).date, 0).getTime();
      const until = ms - LONGEST * MIN, stop = Math.min(until, last + 7 * DAY);
      if (until - last < 60 * MIN) return false;
      const plan = between(last, stop);
      await sell(tx, t.id, plan);
      return stop < until && plan.length > 0;
    });
    await alone(t.id, async (tx) => {
      await tx.order.updateMany({ where: { status: { in: ['RECEIVED', 'ACCEPTED', 'READY', 'ON_THE_ROAD'] }, paidAt: { lt: new Date(ms - LONGEST * MIN) } }, data: { status: 'COMPLETED' } });
      const live = await tx.order.findMany({ where: { status: { in: ['RECEIVED', 'ACCEPTED', 'READY', 'ON_THE_ROAD'] } }, select: { paidAt: true } });
      const newest = Math.max(0, ...live.map((o) => o.paidAt?.getTime() ?? 0));
      if (live.length < 3) await sell(tx, t.id, ages.map(([m, status]) => ({ at: new Date(ms - m * MIN), status })));
      else if (live.length < 9 && ms - newest > 2 * MIN) await sell(tx, t.id, [{ at: now, status: 'RECEIVED' }]);
      return true;
    });
  } catch (e) { console.error('practice kitchen', e); }
}
