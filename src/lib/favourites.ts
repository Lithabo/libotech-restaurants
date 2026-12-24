import type { Tx } from './db';

/** The two meals that sold most in the last 30 days. */
export async function favourites(tx: Tx): Promise<string[]> {
  const rows = await tx.orderItem.groupBy({
    by: ['menuItemId'], _sum: { qty: true }, orderBy: { _sum: { qty: 'desc' } }, take: 2,
    where: { order: { paidAt: { gte: new Date(Date.now() - 30 * 86_400_000) }, status: { not: 'DECLINED' } } },
  });
  return rows.map((r) => r.menuItemId);
}
