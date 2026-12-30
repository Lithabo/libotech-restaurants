import type { Tx } from './db';
import { instant, local } from './hours';

const DAY = 86_400_000, STEP = 30;
const LIVE = ['RECEIVED', 'ACCEPTED', 'READY', 'ON_THE_ROAD'] as const;
const counted = { status: { notIn: ['DECLINED' as const, 'CANCELLED' as const, 'PENDING_PAYMENT' as const] } };

/** Takings as they add up through the day, beside the same day last week. */
export async function dayCurve(tx: Tx, now = new Date()) {
  const start = instant(local(now).date, 0).getTime(), before = start - 7 * DAY;
  const read = (from: number, to: number) => tx.order.findMany({ where: { ...counted, paidAt: { gte: new Date(from), lte: new Date(to) } }, select: { paidAt: true, totalCents: true } });
  const [today, last] = [await read(start, now.getTime()), await read(before, before + DAY - 1)];
  const minutes = (at: Date, from: number) => (at.getTime() - from) / 60_000;
  const all = [...today.map((o) => minutes(o.paidAt!, start)), ...last.map((o) => minutes(o.paidAt!, before)), local(now).minutes];
  const open = Math.floor(Math.max(0, Math.min(...all)) / 60) * 60, close = Math.min(1440, Math.max(Math.ceil(Math.max(...all) / 60) * 60, open + 240));
  const upTo = (rows: typeof today, from: number, m: number) => rows.reduce((t, o) => t + (minutes(o.paidAt!, from) <= m ? o.totalCents : 0), 0);
  const nowAt = local(now).minutes;
  const marks = Array.from({ length: (close - open) / STEP + 1 }, (_, i) => open + i * STEP);
  return {
    open, close, now: nowAt, today: today.reduce((t, o) => t + o.totalCents, 0), sameTime: upTo(last, before, nowAt),
    points: marks.map((m) => ({ m, last: upTo(last, before, m), today: m <= nowAt ? upTo(today, start, m) : null })),
  };
}

export const liveOrders = (tx: Tx) => tx.order.findMany({ where: { status: { in: [...LIVE] } }, include: { items: { select: { name: true, qty: true, menuItemId: true }, orderBy: { unitCents: 'desc' } } }, orderBy: { createdAt: 'asc' }, take: 60 });

/** The photo of each meal, for lists that only know the meal's name or number. */
export async function photos(tx: Tx) {
  const rows = await tx.menuItem.findMany({ select: { id: true, name: true, imageId: true }, orderBy: { archived: 'desc' } });
  return { byId: new Map(rows.map((r) => [r.id, r.imageId])), byName: new Map(rows.map((r) => [r.name, r.imageId])) };
}
