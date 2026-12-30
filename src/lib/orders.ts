import { audit, withTenant, type Tx } from './db';
import { token } from './crypto';
import { openUntil, slots } from './hours';
import { mealCard } from './meal-card';
import { freeMealValue, orderTotals, priceLine, UserError, type VoucherData } from './pricing';
import { queueForStatus } from './notify';
import { checkStock, moveStock } from './stock';
import type { OrderStatus } from '@/generated/prisma/enums';

export type CartLine = { itemId: string; optionIds: string[]; qty: number; note?: string };
export type PlaceOrder = {
  lines: CartLine[];
  type: 'DELIVERY' | 'COLLECTION';
  name: string;
  phone: string;
  email: string;
  zoneId?: string;
  address?: string;
  scheduledFor?: string;
  notes?: string;
  voucherCode?: string;
  usePoints?: boolean;
  useFreeMeal?: boolean;
  /** Pay in person, when collecting or when the driver arrives. */
  payOnSite?: boolean;
  /** The signed-in customer, if any. Points need a proven email address. */
  signedInCustomerId?: string;
  whatsappOptIn: boolean;
  marketingOptIn?: boolean;
  viaMarket?: boolean;
};

const HOLD_MINUTES = 30;

export const canPayOnSite = (t: { payAtCounter: boolean; payAtDoor: boolean }, type: 'DELIVERY' | 'COLLECTION') => (type === 'DELIVERY' ? t.payAtDoor : t.payAtCounter);
/** The food is ordered, but nobody has taken the money yet. */
export const owesOnSite = (p: { provider: string; status: string } | null | undefined) => p?.provider === 'onsite' && p.status === 'PENDING';

export const menuInclude = {
  groups: { orderBy: { sort: 'asc' as const }, include: { options: { orderBy: { sort: 'asc' as const } } } },
};

export async function pointsBalance(tx: Tx, customerId: string): Promise<number> {
  const sum = await tx.loyaltyEntry.aggregate({ where: { customerId }, _sum: { points: true } });
  return sum._sum.points ?? 0;
}

/** Checks a code and explains, in plain words, why it cannot be used. */
export async function checkVoucher(tx: Tx, code: string, email: string, subtotalCents: number, now: Date) {
  const v = await tx.voucher.findFirst({ where: { code: code.trim().toUpperCase(), active: true } });
  if (!v || (v.endsAt && v.endsAt < now)) throw new UserError('That promo code is not active. Check the spelling.');
  if (subtotalCents < v.minSpendCents) throw new UserError(`${v.code} needs meals worth at least R${v.minSpendCents / 100}.`);
  if (v.maxUses !== null && (await tx.voucherUse.count({ where: { voucherId: v.id } })) >= v.maxUses) throw new UserError(`${v.code} has been fully used.`);
  if (v.oncePerPerson && email && (await tx.voucherUse.count({ where: { voucherId: v.id, email } }))) throw new UserError(`${v.code} can be used once per person.`);
  return v;
}

export async function placeOrder(tenantId: string, input: PlaceOrder, now = new Date()) {
  await releaseUnpaid(tenantId, now);
  return withTenant(tenantId, async (tx) => {
    const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    if (tenant.state !== 'ACTIVE') throw new UserError('This kitchen is not taking online orders yet.');
    if (tenant.paused) throw new UserError('The kitchen has paused orders. Please try again a little later.');
    if (input.type === 'DELIVERY' && !tenant.deliveryEnabled) throw new UserError('Delivery is off right now. Choose collection.');
    if (input.type === 'COLLECTION' && !tenant.collectionEnabled) throw new UserError('Collection is off right now. Choose delivery.');
    if (input.payOnSite && !canPayOnSite(tenant, input.type)) throw new UserError('This kitchen needs you to pay online for that. Choose online payment.');
    if (!input.lines.length) throw new UserError('Your docket is empty.');
    if (input.lines.length > 60) throw new UserError('That order is too large to place online. Please call us.');

    const [hours, special] = await Promise.all([tx.openingHours.findMany(), tx.specialHours.findMany()]);
    const zone = input.type === 'DELIVERY' ? await tx.deliveryZone.findFirst({ where: { id: input.zoneId ?? '' } }) : null;
    if (input.type === 'DELIVERY' && !zone) throw new UserError('Choose your area so we can work out delivery.');
    if (input.type === 'DELIVERY' && !input.address?.trim()) throw new UserError('Add your street address.');

    let scheduledFor: Date | null = null;
    if (input.scheduledFor) {
      scheduledFor = new Date(input.scheduledFor);
      const lead = tenant.prepMinutes + (zone?.minutes ?? 0);
      const ok = slots(now, hours, special, lead).some((s) => s.getTime() === scheduledFor!.getTime());
      if (!ok) throw new UserError('That time is no longer available. Pick another one.');
    } else if (!openUntil(now, hours, special)) {
      throw new UserError('We are closed right now. Schedule your order for later.');
    }

    const ids = [...new Set(input.lines.map((l) => l.itemId))];
    const items = await tx.menuItem.findMany({ where: { id: { in: ids }, archived: false }, include: menuInclude });
    const lines = input.lines.map((l) => {
      const item = items.find((i) => i.id === l.itemId);
      if (!item) throw new UserError('A meal on your docket is no longer on the menu. Remove it to continue.');
      return { ...l, item, ...priceLine(item, l.optionIds, l.qty) };
    });
    await checkStock(tx, lines.map((l) => ({ itemId: l.itemId, qty: l.qty, name: l.item.name })));
    const subtotalCents = lines.reduce((t, l) => t + l.lineCents, 0);
    if (subtotalCents < tenant.minOrderCents) throw new UserError(`The smallest order is R${tenant.minOrderCents / 100}.`);

    const email = input.email.trim().toLowerCase();
    const known = await tx.customer.findUnique({ where: { tenantId_email: { tenantId, email } } });
    const signedIn = !!known && known.id === input.signedInCustomerId;
    // Someone who only types an email address must not change that person's saved details.
    const customer =
      known && !signedIn
        ? known
        : await tx.customer.upsert({
            where: { tenantId_email: { tenantId, email } },
            create: { tenantId, email, name: input.name, phone: input.phone, marketingOptIn: !!input.marketingOptIn },
            update: { name: input.name, phone: input.phone, ...(input.marketingOptIn ? { marketingOptIn: true } : {}) },
          });

    // Locks stop two checkouts at the same moment from sharing a voucher or points.
    let voucher: (VoucherData & { id: string }) | null = null;
    if (input.voucherCode?.trim()) {
      await tx.$queryRaw`SELECT "id" FROM "Voucher" WHERE "code" = ${input.voucherCode.trim().toUpperCase()} FOR UPDATE`;
      voucher = await checkVoucher(tx, input.voucherCode, email, subtotalCents, now);
    }
    let points = 0;
    if (input.usePoints) {
      if (!signedIn) throw new UserError('Sign in to use your points.');
      await tx.$queryRaw`SELECT "id" FROM "Customer" WHERE "id" = ${customer.id} FOR UPDATE`;
      points = await pointsBalance(tx, customer.id);
    }

    let freeMealCents = 0;
    if (input.useFreeMeal) {
      if (!signedIn) throw new UserError('Sign in to use your free meal.');
      await tx.$queryRaw`SELECT "id" FROM "Customer" WHERE "id" = ${customer.id} FOR UPDATE`;
      if (!(await mealCard(tx, tenant, customer.id))?.ready) throw new UserError('Your free meal is not ready yet, or it is already on another order.');
      freeMealCents = freeMealValue(lines.map((l) => l.unitCents), tenant.freeMealMaxCents);
    }

    const t = orderTotals({ subtotalCents, freeMealCents, voucher, points, pointValueCents: tenant.pointValueCents, deliveryCents: zone?.feeCents ?? 0, vatRateBp: tenant.vatRateBp });
    const { nextOrder } = await tx.tenant.update({ where: { id: tenantId }, data: { nextOrder: { increment: 1 } }, select: { nextOrder: true } });
    const reference = `${tenant.slug}-${token(12)}`;
    // Nothing to pay means nothing to collect, so a free order takes the usual path.
    const onSite = !!input.payOnSite && t.totalCents > 0;
    const order = await tx.order.create({
      data: {
        tenantId,
        number: nextOrder - 1,
        token: token(),
        customerId: customer.id,
        type: input.type,
        status: onSite ? 'RECEIVED' : 'PENDING_PAYMENT',
        name: input.name.trim(),
        phone: input.phone,
        email,
        address: input.type === 'DELIVERY' ? input.address!.trim() : '',
        zoneName: zone?.name ?? '',
        scheduledFor,
        notes: input.notes?.trim() ?? '',
        subtotalCents,
        deliveryCents: zone?.feeCents ?? 0,
        voucherCode: voucher?.code ?? null,
        whatsappOptIn: input.whatsappOptIn,
        viaMarket: !!input.viaMarket,
        createdAt: now,
        ...t,
        items: {
          create: lines.map((l) => ({
            tenantId,
            menuItemId: l.item.id,
            name: l.item.name,
            note: l.note?.trim().slice(0, 140) ?? '',
            qty: l.qty,
            unitCents: l.unitCents,
            lineCents: l.lineCents,
            optionIds: l.optionIds,
            options: l.options,
          })),
        },
        payment: { create: { tenantId, reference, provider: onSite ? 'onsite' : 'paystack', amountCents: t.totalCents } },
      },
    });
    if (voucher) await tx.voucherUse.create({ data: { tenantId, voucherId: voucher.id, orderId: order.id, email } });
    if (t.pointsRedeemed) await tx.loyaltyEntry.create({ data: { tenantId, customerId: customer.id, orderId: order.id, points: -t.pointsRedeemed, reason: 'Used on an order' } });
    if (onSite) {
      await tx.orderEvent.create({ data: { tenantId, orderId: order.id, status: 'RECEIVED', at: now } });
      await moveStock(tx, tenantId, order.id, 'use', 'Online order');
      await queueForStatus(tx, order);
    }
    return { orderId: order.id, token: order.token, number: order.number, reference, totalCents: t.totalCents, email, onSite };
  });
}

/** Gives back vouchers and points held by checkouts that were never paid. */
export async function releaseUnpaid(tenantId: string, now = new Date()) {
  await withTenant(tenantId, async (tx) => {
    const stale = await tx.order.findMany({ where: { status: 'PENDING_PAYMENT', createdAt: { lt: new Date(now.getTime() - HOLD_MINUTES * 60_000) } }, select: { id: true } });
    for (const { id } of stale) {
      const done = await tx.order.updateMany({ where: { id, status: 'PENDING_PAYMENT' }, data: { status: 'CANCELLED', updatedAt: now } });
      if (done.count) await giveBack(tx, tenantId, id);
    }
  });
}

/** Drops a checkout at once when the payment page could not be opened. */
export async function abandonOrder(tenantId: string, orderId: string) {
  await withTenant(tenantId, async (tx) => {
    const done = await tx.order.updateMany({ where: { id: orderId, status: 'PENDING_PAYMENT' }, data: { status: 'CANCELLED', updatedAt: new Date() } });
    if (done.count) await giveBack(tx, tenantId, orderId);
  });
}

async function giveBack(tx: Tx, tenantId: string, orderId: string) {
  await tx.voucherUse.deleteMany({ where: { orderId } });
  const net = await tx.loyaltyEntry.groupBy({ by: ['customerId'], where: { orderId }, _sum: { points: true } });
  for (const n of net) if (n._sum.points) await tx.loyaltyEntry.create({ data: { tenantId, customerId: n.customerId, orderId, points: -n._sum.points, reason: 'Order cancelled' } });
}

export type PaymentNews = { reference: string; amount: number; currency: string; eventKey: string };

/**
 * The only way an order that is paid online reaches the kitchen. Safe to call again with the same
 * news, which Paystack does when it retries.
 */
export async function confirmPayment(tenantId: string, news: PaymentNews, now = new Date()): Promise<'confirmed' | 'repeat' | 'mismatch' | 'unknown'> {
  return withTenant(tenantId, async (tx) => {
    const payment = await tx.payment.findUnique({ where: { reference: news.reference } });
    if (!payment) return 'unknown';
    const order = (await tx.$queryRaw<{ id: string; status: OrderStatus }[]>`SELECT "id", "status"::text AS "status" FROM "Order" WHERE "id" = ${payment.orderId} FOR UPDATE`)[0]!;
    const fresh = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
    if (!['PENDING', 'FAILED', 'MISMATCH'].includes(fresh.status)) return 'repeat';
    await tx.webhookEvent.upsert({ where: { tenantId_key: { tenantId, key: news.eventKey } }, create: { tenantId, key: news.eventKey }, update: {} });
    if (news.amount !== fresh.amountCents || news.currency !== 'ZAR') {
      await tx.payment.update({ where: { id: fresh.id }, data: { status: 'MISMATCH', note: `Received ${news.currency} ${news.amount} cents` } });
      await audit(tx, tenantId, 'Paystack', 'Payment amount did not match', news.reference);
      return 'mismatch';
    }
    await tx.payment.update({ where: { id: fresh.id }, data: { status: 'PAID' } });
    const paid = await tx.order.update({ where: { id: order.id }, data: { status: 'RECEIVED', paidAt: now, updatedAt: now } });
    await tx.orderEvent.create({ data: { tenantId, orderId: order.id, status: 'RECEIVED', at: now } });
    await moveStock(tx, tenantId, order.id, 'use', 'Online order');
    if (order.status === 'CANCELLED') await reclaim(tx, tenantId, paid);
    await queueForStatus(tx, paid);
    return 'confirmed';
  });
}

/** The customer paid after the hold ran out: honour the price they paid. */
async function reclaim(tx: Tx, tenantId: string, o: { id: string; customerId: string | null; pointsRedeemed: number; voucherCode: string | null; email: string }) {
  if (o.pointsRedeemed && o.customerId) await tx.loyaltyEntry.create({ data: { tenantId, customerId: o.customerId, orderId: o.id, points: -o.pointsRedeemed, reason: 'Used on an order' } });
  const v = o.voucherCode ? await tx.voucher.findFirst({ where: { code: o.voucherCode } }) : null;
  if (v) await tx.voucherUse.create({ data: { tenantId, voucherId: v.id, orderId: o.id, email: o.email } });
}

export function nextStatus(status: OrderStatus, type: 'DELIVERY' | 'COLLECTION'): OrderStatus | null {
  switch (status) {
    case 'RECEIVED': return 'ACCEPTED';
    case 'ACCEPTED': return 'READY';
    case 'READY': return type === 'DELIVERY' ? 'ON_THE_ROAD' : 'COMPLETED';
    case 'ON_THE_ROAD': return 'COMPLETED';
    default: return null;
  }
}

/** Moves an order one step. "from" is what the screen showed, so two people tapping cannot skip a step.
 * An order that is paid on site can only be finished by saying how the money came in. */
export async function advanceOrder(tenantId: string, orderId: string, from: OrderStatus, byName: string, now = new Date(), paidBy?: 'cash' | 'card') {
  return withTenant(tenantId, async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { payment: true } });
    const to = order && nextStatus(from, order.type);
    if (!order || !to) throw new UserError('That order cannot move any further.');
    const takesMoney = to === 'COMPLETED' && owesOnSite(order.payment);
    if (takesMoney && !paidBy) throw new UserError('Take the money first, then choose cash or card.');
    // Money taken at the counter belongs to the open till, so the cash-up adds up. With no till open, or more than one, nobody can say whose it is.
    const shifts = takesMoney && order.type === 'COLLECTION' ? await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Shift" WHERE "closedAt" IS NULL FOR SHARE` : [];
    const moved = await tx.order.updateMany({ where: { id: orderId, status: from }, data: { status: to, updatedAt: now, ...(takesMoney ? { paidAt: now, ...(shifts.length === 1 ? { shiftId: shifts[0]!.id } : {}) } : {}) } });
    if (!moved.count) return false;
    if (takesMoney) await tx.payment.update({ where: { orderId }, data: { provider: paidBy!, status: 'PAID' } });
    await tx.orderEvent.create({ data: { tenantId, orderId, status: to, byName, at: now } });
    if (to === 'COMPLETED' && order.pointsEarned && order.customerId) await tx.loyaltyEntry.create({ data: { tenantId, customerId: order.customerId, orderId, points: order.pointsEarned, reason: 'Earned on an order' } });
    await queueForStatus(tx, { ...order, status: to });
    return true;
  });
}

/** Declines an order. If it was paid, the caller then sends the refund to Paystack. */
export async function declineOrder(tenantId: string, orderId: string, reason: string, byName: string, now = new Date()) {
  return withTenant(tenantId, async (tx) => {
    const [was] = await tx.$queryRaw<{ status: OrderStatus }[]>`SELECT "status"::text AS "status" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
    const owes = owesOnSite(await tx.payment.findUnique({ where: { orderId } }));
    // An unpaid delivery can still be closed when nobody opens the door.
    const moved = await tx.order.updateMany({ where: { id: orderId, status: { in: ['RECEIVED', 'ACCEPTED', 'READY', ...(owes ? ['ON_THE_ROAD' as const] : [])] } }, data: { status: 'DECLINED', updatedAt: now } });
    if (!moved.count) throw new UserError('That order can no longer be declined.');
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    const payment = await tx.payment.update({ where: { orderId }, data: { status: owes ? 'FAILED' : order.totalCents ? 'REFUND_PENDING' : 'REFUNDED', note: reason } });
    await tx.orderEvent.create({ data: { tenantId, orderId, status: 'DECLINED', byName, at: now } });
    await giveBack(tx, tenantId, orderId);
    // Once cooking starts the ingredients are used, whether or not the customer pays.
    if (was!.status === 'RECEIVED') await moveStock(tx, tenantId, orderId, 'return', byName);
    await audit(tx, tenantId, byName, 'Declined an order', `No. ${order.number}: ${reason}`);
    await queueForStatus(tx, order);
    return payment;
  });
}

