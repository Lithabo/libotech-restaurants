import { Board, type BoardOrder } from '../board';
import type { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { clock, dayAndTime, orderNo, rand } from '@/lib/format';
import { owesOnSite } from '@/lib/orders';
import { photos } from '@/lib/today';

export async function OrderBoard({ tenant, staff }: Awaited<ReturnType<typeof requireStaff>>) {
  const now = Date.now();
  const { rows, pics } = await withTenant(tenant.id, async (tx) => ({
    rows: await tx.order.findMany({
      where: staff.role === 'DRIVER' ? { type: 'DELIVERY', status: { in: ['READY', 'ON_THE_ROAD'] } } : { OR: [{ status: { in: ['RECEIVED', 'ACCEPTED', 'READY', 'ON_THE_ROAD'] } }, { status: 'DECLINED', payment: { status: 'REFUND_PENDING' } }] },
      include: { items: true, payment: true }, orderBy: { createdAt: 'asc' }, take: 200,
    }),
    pics: await photos(tx),
  }));
  const orders = rows.map((o): BoardOrder => ({
    id: o.id, number: orderNo(o.number), status: o.status, type: o.type, till: o.channel === 'TILL', table: o.tableName, how: o.payment?.provider === 'cash' ? 'in cash' : o.payment?.provider === 'card' ? 'by card' : 'online', name: o.name, phone: o.phone, address: o.type === 'DELIVERY' ? `${o.address}, ${o.zoneName}` : '', notes: o.notes, total: rand(o.totalCents),
    due: o.scheduledFor ? dayAndTime(o.scheduledFor) : '', owes: owesOnSite(o.payment), paid: clock(o.paidAt ?? o.createdAt), waited: Math.max(0, Math.floor((now - (o.paidAt ?? o.createdAt).getTime()) / 60_000)),
    lines: o.items.map((i) => ({ id: i.id, text: `${i.qty} ${i.name}`, photo: pics.byId.get(i.menuItemId), extra: [...(i.options as { name: string }[]).map((x) => x.name), i.note].filter(Boolean).join(', ') })),
  }));
  return <Board orders={orders} canDecline={staff.role === 'OWNER' || staff.role === 'MANAGER'} driver={staff.role === 'DRIVER'} />;
}
