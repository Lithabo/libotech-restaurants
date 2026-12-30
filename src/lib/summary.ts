import { withTenant, type Tx } from './db';
import { clock, dayName, rand } from './format';
import { instant, local, windowOn } from './hours';

const DAY = 86_400_000;
const before = (date: string, days: number) => local(new Date(instant(date, 720).getTime() - days * DAY)).date;
const weekday = (date: string) => new Intl.DateTimeFormat('en-ZA', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

/** When a summary can be sent: in the evening about the same day, or the next morning about the day before. */
export const times: [minutes: number, label: string][] = [[1200, '20:00'], [1260, '21:00'], [1320, '22:00'], [1380, '23:00'], [420, '07:00 the next morning']];

/** The latest day whose summary time has passed. */
export function dayDue(at: number, now: Date): string {
  const l = local(now);
  return before(l.date, (at < 720 ? 1 : 0) + (l.minutes >= at ? 0 : 1));
}

/** One day in numbers, up to a moment, beside the same day last week up to the same time. */
export async function dayInShort(tx: Tx, date: string, now = new Date()) {
  const from = instant(date, 0), end = new Date(Math.min(now.getTime(), from.getTime() + DAY - 1));
  const paid = (a: Date, b: Date) => ({ paidAt: { gte: a, lte: b }, status: { notIn: ['DECLINED' as const, 'CANCELLED' as const, 'PENDING_PAYMENT' as const] } });
  const week = (d: Date) => new Date(d.getTime() - 7 * DAY);
  const sum = await tx.order.aggregate({ where: paid(from, end), _sum: { totalCents: true }, _count: true });
  const last = await tx.order.aggregate({ where: paid(week(from), week(end)), _sum: { totalCents: true } });
  const till = await tx.order.aggregate({ where: { ...paid(from, end), channel: 'TILL' }, _sum: { totalCents: true } });
  const declined = await tx.order.count({ where: { paidAt: { gte: from, lte: end }, status: 'DECLINED' } });
  const meals = await tx.orderItem.groupBy({ by: ['name'], where: { order: paid(from, end) }, _sum: { qty: true }, orderBy: [{ _sum: { qty: 'desc' } }, { name: 'asc' }], take: 3 });
  const low = await tx.$queryRaw<{ name: string }[]>`SELECT "name" FROM "StockItem" WHERE NOT "archived" AND "qty" <= "lowAt" AND "lowAt" > 0 ORDER BY "name"`;
  return {
    date, until: end.getTime() === now.getTime() ? clock(now) : null,
    totalCents: sum._sum.totalCents ?? 0, orders: sum._count, lastWeekCents: last._sum.totalCents ?? 0, tillCents: till._sum.totalCents ?? 0, declined,
    meals: meals.map((m) => ({ name: m.name, n: m._sum.qty ?? 0 })), low: low.map((l) => l.name),
  };
}
export type DayInShort = Awaited<ReturnType<typeof dayInShort>>;

/** The words the owner reads: a headline, a line for the phone's screen, and the whole message. */
export function sayDay(d: DayInShort, shop: string) {
  const day = weekday(d.date), many = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
  const against = !d.lastWeekCents ? '' : (() => { const c = Math.round(((d.totalCents - d.lastWeekCents) / d.lastWeekCents) * 100); return c ? `${Math.abs(c)}% ${c > 0 ? 'more' : 'less'} than last ${day}` : `the same as last ${day}`; })();
  const top = d.meals.map((m) => `${m.name} (${m.n})`).join(', ');
  const lines = [
    `${dayName(d.date)}${d.until ? `, up to ${d.until}` : ''}`,
    d.orders ? `You sold ${rand(d.totalCents)} from ${many(d.orders, 'order')}${against ? `, ${against}` : ''}.` : `No sales${d.until ? ' yet' : ''}.`,
    d.orders ? `The average order was ${rand(Math.round(d.totalCents / d.orders))}.` : '',
    d.tillCents ? `${rand(d.tillCents)} was at the counter and ${rand(d.totalCents - d.tillCents)} was online.` : '',
    top ? `Best sellers: ${top}.` : '',
    d.declined ? `${many(d.declined, 'order')} ${d.declined === 1 ? 'was' : 'were'} declined.` : '',
    d.low.length ? `Running low: ${d.low.slice(0, 8).join(', ')}${d.low.length > 8 ? ` and ${d.low.length - 8} more` : ''}.` : '',
  ].filter(Boolean);
  return {
    subject: d.orders ? `${shop}: ${rand(d.totalCents)} on ${day}` : `${shop}: no sales on ${day}`,
    short: [d.orders ? `${many(d.orders, 'order')}${against ? `, ${against}` : ''}.` : 'No orders were paid for.', d.meals[0] && `Best seller: ${d.meals[0].name}.`, d.low.length > 0 && `${d.low.length} running low.`].filter(Boolean).join(' '),
    text: lines.join('\n\n'),
  };
}

/** Puts one day's summary in the outbox, for the owner's email and for each phone an owner or manager switched on. */
export async function writeSummary(tx: Tx, t: { id: string; name: string; summaryEmail: string }, date: string, now: Date, onlyStaff?: string) {
  const payload = sayDay(await dayInShort(tx, date, now), t.name), base = { tenantId: t.id, template: 'daily_summary', payload };
  const phones = await tx.pushSub.findMany({ where: { staff: { active: true, role: { in: ['OWNER', 'MANAGER'] }, ...(onlyStaff ? { id: onlyStaff } : {}) } }, select: { id: true } });
  if (t.summaryEmail) await tx.notification.create({ data: { ...base, channel: 'email', recipient: t.summaryEmail } });
  for (const p of phones) await tx.notification.create({ data: { ...base, channel: 'push', recipient: p.id } });
  return phones.length + (t.summaryEmail ? 1 : 0);
}

/** Run by the hourly job. Each day is claimed in the same step that writes it, so it is sent once however often this runs. */
export async function queueSummary(tenantId: string, now = new Date()): Promise<boolean> {
  return withTenant(tenantId, async (tx) => {
    const t = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    if (t.summaryAt === null) return false;
    const date = dayDue(t.summaryAt, now);
    if (!(await tx.tenant.updateMany({ where: { id: tenantId, summarySent: { lt: date } }, data: { summarySent: date } })).count) return false;
    // A closed day with nothing sold needs no message.
    const open = windowOn(instant(date, 720), await tx.openingHours.findMany(), await tx.specialHours.findMany());
    if (!open && !(await tx.order.count({ where: { paidAt: { gte: instant(date, 0), lt: instant(date, 1440) } } }))) return false;
    return (await writeSummary(tx, t, date, now)) > 0;
  });
}
