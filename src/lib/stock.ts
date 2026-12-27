import type { Tx } from './db';
import { UserError } from './pricing';

/** Meals that cannot be made even once, with the ingredient that is missing. */
export async function missing(tx: Tx): Promise<Map<string, string>> {
  const rows = await tx.$queryRaw<{ menuItemId: string; name: string }[]>`
    SELECT r."menuItemId", min(s."name") AS name FROM "RecipeLine" r JOIN "StockItem" s ON s."id" = r."stockItemId"
    WHERE NOT s."archived" AND s."qty" < r."qty" GROUP BY 1`;
  return new Map(rows.map((r) => [r.menuItemId, r.name]));
}

/** Refuses an order that needs more of an ingredient than the kitchen has. */
export async function checkStock(tx: Tx, lines: { itemId: string; qty: number; name: string }[]) {
  const recipe = await tx.recipeLine.findMany({ where: { menuItemId: { in: lines.map((l) => l.itemId) }, stockItem: { archived: false } }, include: { stockItem: true } });
  const need = new Map<string, { have: number; want: number; meal: string }>();
  for (const l of lines) for (const r of recipe.filter((x) => x.menuItemId === l.itemId)) {
    const n = need.get(r.stockItemId) ?? { have: r.stockItem.qty, want: 0, meal: l.name };
    n.want += r.qty * l.qty;
    need.set(r.stockItemId, n);
    if (n.want > n.have) throw new UserError(r.qty > n.have ? `${l.name} is sold out. Remove it to continue.` : `There is not enough left for that many ${l.name}. Choose fewer.`);
  }
}

/** Takes what an order uses off the shelf, or puts it back. */
export async function moveStock(tx: Tx, tenantId: string, orderId: string, direction: 'use' | 'return', by: string) {
  const rows = await tx.$queryRaw<{ id: string; need: bigint }[]>`
    SELECT r."stockItemId" AS id, sum(r."qty" * i."qty")::bigint AS need FROM "OrderItem" i JOIN "RecipeLine" r ON r."menuItemId" = i."menuItemId"
    JOIN "StockItem" s ON s."id" = r."stockItemId" AND NOT s."archived" WHERE i."orderId" = ${orderId} GROUP BY 1 ORDER BY 1`;
  for (const r of rows) {
    const delta = Number(r.need) * (direction === 'use' ? -1 : 1);
    await tx.stockItem.update({ where: { id: r.id }, data: { qty: { increment: delta } } });
    await tx.stockMove.create({ data: { tenantId, stockItemId: r.id, delta, reason: direction === 'use' ? 'Sold' : 'Order declined', byName: by, orderId } });
  }
}
