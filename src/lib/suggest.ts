import type { Tx } from './db';

/** What goes with what, by meal id, best first. Counts only: no names, numbers or customers leave the database. */
export type Pairs = Record<string, { id: string; score: number }[]>;
export type Suggest = { pairs: Pairs; popular: string[]; mine: string[] };

const DAYS = 90, ORDERS = 2000, TOGETHER = 3, KEEP = 6;

/** Meals bought in the same order, from the last few months. A pair seen fewer than three times is chance, not a habit. */
export async function pairs(tx: Tx, now = new Date()): Promise<Pairs> {
  const rows = await tx.$queryRaw<{ a: string; b: string; score: number }[]>`
    WITH recent AS (SELECT "id" FROM "Order" WHERE "paidAt" >= ${new Date(now.getTime() - DAYS * 86_400_000)} AND "paidAt" <= ${now} AND "status"::text NOT IN ('DECLINED','CANCELLED','PENDING_PAYMENT') ORDER BY "paidAt" DESC LIMIT ${ORDERS}),
      had AS (SELECT DISTINCT i."orderId", i."menuItemId" AS id FROM "OrderItem" i JOIN recent r ON r."id" = i."orderId"),
      total AS (SELECT id, count(*) AS n FROM had GROUP BY id),
      both_ AS (SELECT x.id AS a, y.id AS b, count(*) AS n FROM had x JOIN had y ON y."orderId" = x."orderId" AND y.id <> x.id GROUP BY 1, 2 HAVING count(*) >= ${TOGETHER}),
      ranked AS (SELECT p.a, p.b, (p.n / sqrt(ta.n * tb.n))::float8 AS score, row_number() OVER (PARTITION BY p.a ORDER BY p.n / sqrt(ta.n * tb.n) DESC, p.b) AS place
        FROM both_ p JOIN total ta ON ta.id = p.a JOIN total tb ON tb.id = p.b)
    SELECT a, b, score FROM ranked WHERE place <= ${KEEP} ORDER BY a, place`;
  const out: Pairs = {};
  for (const r of rows) (out[r.a] ??= []).push({ id: r.b, score: Number(r.score) });
  return out;
}

const best = async (tx: Tx, where: object, take: number) =>
  (await tx.orderItem.groupBy({ by: ['menuItemId'], _count: true, orderBy: [{ _count: { menuItemId: 'desc' } }, { menuItemId: 'asc' }], take, where: { order: { status: { notIn: ['DECLINED', 'CANCELLED', 'PENDING_PAYMENT'] }, ...where } } })).map((r) => r.menuItemId);

const kept = new Map<string, { at: number; value: Omit<Suggest, 'mine'> }>();
/** The shop's habits change slowly, so they are worked out once every ten minutes. A signed-in customer's own meals are always fresh. */
export async function suggest(tx: Tx, tenantId: string, customerId?: string): Promise<Suggest> {
  let k = kept.get(tenantId);
  if (!k || Date.now() - k.at > 600_000) {
    k = { at: Date.now(), value: { pairs: await pairs(tx), popular: await best(tx, { paidAt: { gte: new Date(Date.now() - DAYS * 86_400_000) } }, 12) } };
    kept.set(tenantId, k);
  }
  return { ...k.value, mine: customerId ? await best(tx, { customerId }, 8) : [] };
}

type Meal = { id: string; available: boolean; section: string };
/** Up to three meals to offer beside a docket: what others had with it first, then what this customer likes, then what sells. */
export function choose(docket: string[], meals: Meal[], s: Suggest, usual: string[] = [], max = 3): string[] {
  if (!docket.length) return [];
  const on = new Set(docket), byId = new Map(meals.map((m) => [m.id, m]));
  const score = new Map<string, number>();
  const add = (id: string, n: number) => { if (!on.has(id) && byId.get(id)?.available) score.set(id, (score.get(id) ?? 0) + n); };
  for (const id of on) for (const p of s.pairs[id] ?? []) add(p.id, p.score);
  for (const id of new Set([...usual, ...s.mine])) add(id, 0.25);
  // A best seller only fills a gap when it is a different kind of food: nobody needs a second burger pushed on them.
  const sections = new Set(docket.map((id) => byId.get(id)?.section));
  s.popular.forEach((id, i) => { if (!sections.has(byId.get(id)?.section)) add(id, 0.02 - i * 0.001); });
  return [...score].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max).map(([id]) => id);
}
