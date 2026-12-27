import type { Tx } from './db';
import { instant, local } from './hours';

export type Range = 'day' | 'week' | 'month';
const DAY = 86_400_000;

/** Paid orders that were not declined, grouped on South African time. */
export async function sales(tx: Tx, range: Range, now = new Date()) {
  const days = { day: 1, week: 7, month: 30 }[range];
  const from = instant(local(new Date(now.getTime() - (days - 1) * DAY)).date, 0);
  // Compares with the same length of time just before, up to the same time of day.
  const before = new Date(from.getTime() - days * DAY);
  const beforeEnd = new Date(now.getTime() - days * DAY);
  const good = { status: { notIn: ['DECLINED' as const, 'CANCELLED' as const, 'PENDING_PAYMENT' as const] } };
  const now_ = { ...good, paidAt: { gte: from, lte: now } };
  const [cur, prev] = [
    await tx.order.aggregate({ where: now_, _sum: { totalCents: true }, _count: true }),
    await tx.order.aggregate({ where: { ...good, paidAt: { gte: before, lte: beforeEnd } }, _sum: { totalCents: true } }),
  ];
  const fmt = range === 'day' ? 'HH24' : 'YYYY-MM-DD';
  const rows = await tx.$queryRaw<{ k: string; cents: bigint; n: bigint }[]>`
    SELECT to_char("paidAt" + interval '2 hours', ${fmt}) AS k, sum("totalCents")::bigint AS cents, count(*) AS n
    FROM "Order" WHERE "paidAt" >= ${from} AND "paidAt" <= ${now} AND "status"::text NOT IN ('DECLINED','CANCELLED','PENDING_PAYMENT') GROUP BY 1`;
  const by = new Map(rows.map((r) => [r.k, r]));
  const keys = range === 'day'
    ? (() => { const hs = rows.map((r) => +r.k); const lo = Math.min(9, ...hs), hi = Math.max(20, ...hs); return Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i).padStart(2, '0')); })()
    : Array.from({ length: days }, (_, i) => local(new Date(from.getTime() + i * DAY + DAY / 2)).date);
  const wd = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-ZA', { ...o, timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  const bars = keys.map((k) => ({
    tick: range === 'day' ? k : range === 'week' ? wd(k, { weekday: 'short' }) : String(+k.slice(8)),
    label: range === 'day' ? `${k}:00` : wd(k, { weekday: 'long', day: 'numeric', month: 'long' }),
    cents: Number(by.get(k)?.cents ?? 0), orders: Number(by.get(k)?.n ?? 0),
  }));
  const split = await tx.order.groupBy({ by: ['channel'], where: now_, _sum: { totalCents: true }, _count: true });
  const meals = await tx.$queryRaw<{ name: string; n: bigint; cents: bigint }[]>`
    SELECT i."name", sum(i."qty") AS n, sum(i."lineCents")::bigint AS cents FROM "OrderItem" i JOIN "Order" o ON o."id" = i."orderId"
    WHERE o."paidAt" >= ${from} AND o."paidAt" <= ${now} AND o."status"::text NOT IN ('DECLINED','CANCELLED','PENDING_PAYMENT') GROUP BY 1 ORDER BY 2 DESC, 3 DESC LIMIT 6`;
  const [people] = await tx.$queryRaw<{ total: bigint; back: bigint }[]>`
    SELECT count(o."customerId") AS total, count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "Order" p WHERE p."customerId" = o."customerId" AND p."paidAt" < o."paidAt")) AS back
    FROM "Order" o WHERE o."paidAt" >= ${from} AND o."paidAt" <= ${now} AND o."status"::text NOT IN ('DECLINED','CANCELLED','PENDING_PAYMENT')`;
  return {
    totalCents: cur._sum.totalCents ?? 0, prevCents: prev._sum.totalCents ?? 0, orders: cur._count, bars,
    meals: meals.map((m) => ({ name: m.name, n: Number(m.n), cents: Number(m.cents) })),
    tillCents: split.find((s) => s.channel === 'TILL')?._sum.totalCents ?? 0,
    returning: Number(people!.total) ? Math.round((Number(people!.back) / Number(people!.total)) * 100) : 0,
  };
}
