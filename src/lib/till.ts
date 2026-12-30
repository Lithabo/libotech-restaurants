import { isPractice } from './practice';
import { withTenant, type Tx } from './db';
import { token } from './crypto';
import { menuInclude, type CartLine } from './orders';
import { orderTotals, priceLine, UserError } from './pricing';
import { checkStock, moveStock } from './stock';
import { isStopped } from './billing';

export type Sale = {
  /** Made on the till for each sale, so a double tap or a slow connection never charges twice. */
  key: string;
  lines: CartLine[];
  name: string;
  /** Empty for takeaway. */
  table: string;
  method: 'cash' | 'card';
  tenderedCents?: number;
};

/** A walk-in order. It is paid at the counter, so it goes straight to the kitchen board. */
export async function placeSale(tenantId: string, shift: { id: string; staff: { name: string } }, sale: Sale, now = new Date()) {
  const reference = `till-${sale.key}`;
  const again = async () => {
    const p = await withTenant(tenantId, (tx) => tx.payment.findUnique({ where: { reference }, include: { order: true } }));
    return p && { number: p.order.number, totalCents: p.amountCents, changeCents: Math.max(0, (p.tenderedCents ?? p.amountCents) - p.amountCents) };
  };
  const seen = await again();
  if (seen) return seen;
  try {
    return await withTenant(tenantId, async (tx) => {
      const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
      if (tenant.state !== 'ACTIVE' && !isPractice(tenant)) throw new UserError('This kitchen is not switched on yet. The Takeaway Pro team will let you know when it is.');
      if (isStopped(tenant, now)) throw new UserError('This kitchen is paused because its plan is not paid. The owner can pay under Plan.');
      if (!sale.lines.length) throw new UserError('Add a meal first.');
      if (sale.lines.length > 60) throw new UserError('Split this into two orders.');
      const items = await tx.menuItem.findMany({ where: { id: { in: [...new Set(sale.lines.map((l) => l.itemId))] }, archived: false }, include: menuInclude });
      const lines = sale.lines.map((l) => {
        const item = items.find((i) => i.id === l.itemId);
        if (!item) throw new UserError('A meal is no longer on the menu. Remove it to continue.');
        return { ...l, item, ...priceLine(item, l.optionIds, l.qty) };
      });
      await checkStock(tx, lines.map((l) => ({ itemId: l.itemId, qty: l.qty, name: l.item.name })));
      const subtotalCents = lines.reduce((t, l) => t + l.lineCents, 0);
      const t = orderTotals({ subtotalCents, voucher: null, points: 0, pointValueCents: 0, deliveryCents: 0, vatRateBp: tenant.vatRateBp });
      const tendered = sale.method === 'cash' ? sale.tenderedCents ?? t.totalCents : null;
      if (tendered !== null && tendered < t.totalCents) throw new UserError('That is less than the total. Check the cash you were given.');
      // The shift must still be open at the moment of sale, or the cash-up would miss it.
      const open = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Shift" WHERE "id" = ${shift.id} AND "closedAt" IS NULL FOR SHARE`;
      if (!open.length) throw new UserError('This till was cashed up. Enter your PIN to start again.');
      const { nextOrder } = await tx.tenant.update({ where: { id: tenantId }, data: { nextOrder: { increment: 1 } }, select: { nextOrder: true } });
      const order = await tx.order.create({
        data: {
          tenantId, number: nextOrder - 1, token: token(), channel: 'TILL', type: 'COLLECTION', status: 'RECEIVED', shiftId: shift.id, takenBy: shift.staff.name,
          name: sale.name.trim().slice(0, 60) || 'Walk-in', phone: '', email: '', tableName: sale.table.trim().slice(0, 20), subtotalCents, ...t, pointsEarned: 0, createdAt: now, updatedAt: now, paidAt: now,
          items: { create: lines.map((l) => ({ tenantId, menuItemId: l.item.id, name: l.item.name, note: l.note?.trim().slice(0, 140) ?? '', qty: l.qty, unitCents: l.unitCents, lineCents: l.lineCents, optionIds: l.optionIds, options: l.options })) },
          events: { create: { tenantId, status: 'RECEIVED', byName: shift.staff.name, at: now } },
          payment: { create: { tenantId, reference, provider: sale.method, amountCents: t.totalCents, tenderedCents: tendered, status: 'PAID' } },
        },
      });
      await moveStock(tx, tenantId, order.id, 'use', shift.staff.name);
      return { number: order.number, totalCents: t.totalCents, changeCents: tendered === null ? 0 : tendered - t.totalCents };
    });
  } catch (e) {
    // Two taps at the same instant: the second one finds the first one's order.
    if ((e as { code?: string }).code === 'P2002') { const done = await again(); if (done) return done; }
    throw e;
  }
}

/** What should be in the drawer now: the float plus cash sales that were not refunded. */
export async function drawer(tx: Tx, shiftId: string) {
  const [shift, paid] = [await tx.shift.findUniqueOrThrow({ where: { id: shiftId } }), await tx.payment.groupBy({ by: ['provider'], where: { order: { shiftId }, status: 'PAID' }, _sum: { amountCents: true }, _count: true })];
  const of = (p: string) => paid.find((x) => x.provider === p);
  const cash = of('cash')?._sum.amountCents ?? 0;
  return { floatCents: shift.floatCents, cashCents: cash, cardCents: of('card')?._sum.amountCents ?? 0, sales: paid.reduce((n, p) => n + p._count, 0), expectedCents: shift.floatCents + cash };
}

export async function closeShift(tenantId: string, shiftId: string, countedCents: number) {
  return withTenant(tenantId, async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Shift" WHERE "id" = ${shiftId} FOR UPDATE`;
    const d = await drawer(tx, shiftId);
    const done = await tx.shift.updateMany({ where: { id: shiftId, closedAt: null }, data: { closedAt: new Date(), sessionHash: null, countedCents, expectedCents: d.expectedCents, cardCents: d.cardCents } });
    if (!done.count) throw new UserError('This till was already cashed up.');
    return { ...d, countedCents, differenceCents: countedCents - d.expectedCents };
  });
}
