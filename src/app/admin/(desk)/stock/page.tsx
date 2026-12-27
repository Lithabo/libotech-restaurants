import { StockView } from './view';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { dayAndTime } from '@/lib/format';
import { amount } from '@/lib/stock-format';

export const metadata = { title: 'Stock' };

export default async function StockPage() {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER', 'KITCHEN');
  const d = await withTenant(tenant.id, async (tx) => ({
    stock: await tx.stockItem.findMany({ where: { archived: false }, orderBy: { name: 'asc' }, include: { _count: { select: { recipe: true } }, moves: { where: { orderId: null }, orderBy: { at: 'desc' }, take: 1 } } }),
    meals: await tx.menuItem.findMany({ where: { archived: false }, orderBy: { sort: 'asc' }, include: { recipe: { where: { stockItem: { archived: false } }, include: { stockItem: true } } } }),
  }));
  return <StockView boss={staff.role !== 'KITCHEN'}
    stock={d.stock.map((s) => { const m = s.moves[0]; return { id: s.id, name: s.name, unit: s.unit, qty: s.qty, lowAt: s.lowAt, meals: s._count.recipe, last: m ? `${m.reason}, ${m.delta > 0 ? '+' : ''}${amount(m.delta, s.unit)} by ${m.byName || 'the system'}, ${dayAndTime(m.at)}` : '' }; })}
    recipes={d.meals.map((m) => ({ id: m.id, name: m.name, canMake: m.recipe.length ? Math.max(0, Math.min(...m.recipe.map((r) => Math.floor(r.stockItem.qty / r.qty)))) : null, uses: m.recipe.map((r) => ({ id: r.id, name: r.stockItem.name, qty: r.qty, unit: r.stockItem.unit })) }))} />;
}
