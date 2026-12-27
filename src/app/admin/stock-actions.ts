'use server';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth';
import { audit, withTenant } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { UserError } from '@/lib/pricing';
import { amount } from '@/lib/stock-format';

const BOSS = ['OWNER', 'MANAGER'] as const;
/** People type kilograms and litres; the shelf is kept in whole grams and millilitres. */
function toUnits(s: string, unit: string, name: string, zero = true): number {
  const n = Number(s.replace(',', '.'));
  const q = Math.round(n * (unit === 'each' ? 1 : 1000));
  if (!s || !Number.isFinite(n) || n < 0 || n > 1_000_000 || (!zero && !q)) throw new UserError(`${name}: enter a number${zero ? '' : ' above zero'}.`);
  if (unit === 'each' && !Number.isInteger(n)) throw new UserError(`${name}: use a whole number.`);
  return q;
}

export async function addStock(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff(...BOSS);
  return form(async () => {
    const name = z.string().min(2, 'Name the ingredient.').max(60).parse(text(f, 'name'));
    const unit = z.enum(['each', 'g', 'ml']).parse(text(f, 'unit'));
    const qty = toUnits(text(f, 'qty') || '0', unit, 'In stock now'), lowAt = toUnits(text(f, 'low') || '0', unit, 'Warn me at');
    await withTenant(tenant.id, async (tx) => {
      const old = await tx.stockItem.findUnique({ where: { tenantId_name: { tenantId: tenant.id, name } }, include: { _count: { select: { recipe: true } } } });
      if (old && !old.archived) throw new UserError(`${name} is already on your list.`);
      const s = old ? await tx.stockItem.update({ where: { id: old.id }, data: { unit, qty, lowAt, archived: false } }) : await tx.stockItem.create({ data: { tenantId: tenant.id, name, unit, qty, lowAt } });
      if (old) await tx.recipeLine.deleteMany({ where: { stockItemId: old.id } });
      if (qty) await tx.stockMove.create({ data: { tenantId: tenant.id, stockItemId: s.id, delta: qty, reason: 'First count', byName: staff.name } });
    });
    return `${name} added`;
  });
}

export async function moveItem(id: string, _: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER', 'KITCHEN');
  return form(async () => {
    const what = z.enum(['in', 'waste', 'count']).parse(text(f, 'what'));
    return withTenant(tenant.id, async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "StockItem" WHERE "id" = ${id} FOR UPDATE`;
      const s = await tx.stockItem.findUniqueOrThrow({ where: { id } });
      const n = toUnits(text(f, 'n'), s.unit, s.name, what === 'count');
      const delta = what === 'in' ? n : what === 'waste' ? -n : n - s.qty;
      const after = s.qty + delta;
      await tx.stockItem.update({ where: { id }, data: { qty: after } });
      await tx.stockMove.create({ data: { tenantId: tenant.id, stockItemId: id, delta, reason: { in: 'Delivery', waste: 'Wasted', count: 'Counted' }[what], byName: staff.name } });
      await audit(tx, tenant.id, staff.name, { in: 'Received stock', waste: 'Wrote off stock', count: 'Counted stock' }[what], `${s.name}, now ${amount(after, s.unit)}`);
      return `${s.name}: ${amount(after, s.unit)} in stock`;
    });
  });
}

export async function saveRecipe(_: Result, f: FormData): Promise<Result> {
  const { tenant } = await requireStaff(...BOSS);
  return form(async () => {
    const menuItemId = text(f, 'meal'), stockItemId = text(f, 'item');
    return withTenant(tenant.id, async (tx) => {
      const [meal, s] = [await tx.menuItem.findUnique({ where: { id: menuItemId } }), await tx.stockItem.findUnique({ where: { id: stockItemId } })];
      if (!meal || !s) throw new UserError('Choose a meal and an ingredient.');
      const n = text(f, 'n');
      const qty = s.unit === 'each' ? toUnits(n, 'each', s.name, false) : Math.round(Number(n.replace(',', '.')));
      if (!Number.isFinite(qty) || qty < 1 || qty > 100_000) throw new UserError(`${s.name}: enter the ${s.unit === 'g' ? 'grams' : s.unit === 'ml' ? 'millilitres' : 'number'} one meal uses.`);
      await tx.recipeLine.upsert({ where: { menuItemId_stockItemId: { menuItemId, stockItemId } }, create: { tenantId: tenant.id, menuItemId, stockItemId, qty }, update: { qty } });
      return `${meal.name} now uses ${amount(qty, s.unit)}${s.unit === 'each' ? ' x' : ' of'} ${s.name}`;
    });
  });
}
export async function dropRecipe(id: string): Promise<Result> {
  const { tenant } = await requireStaff(...BOSS);
  return form(async () => { await withTenant(tenant.id, (tx) => tx.recipeLine.deleteMany({ where: { id } })); return ''; });
}
export async function dropStock(id: string): Promise<Result> {
  const { tenant, staff } = await requireStaff(...BOSS);
  return form(async () => { await withTenant(tenant.id, async (tx) => { const s = await tx.stockItem.update({ where: { id }, data: { archived: true } }); await audit(tx, tenant.id, staff.name, 'Stopped tracking', s.name); }); return ''; });
}
