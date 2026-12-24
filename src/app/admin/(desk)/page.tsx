import { Board, type BoardOrder } from './board';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { clock, dayAndTime, orderNo, rand } from '@/lib/format';

export const metadata = { title: 'Orders' };

export default async function Orders() {
  const { tenant, staff } = await requireStaff();
  const now = Date.now();
  const rows = await withTenant(tenant.id, (tx) => tx.order.findMany({
    where: { OR: [{ status: { in: ['RECEIVED', 'ACCEPTED', 'READY', 'ON_THE_ROAD'] } }, { status: 'DECLINED', payment: { status: 'REFUND_PENDING' } }] },
    include: { items: true, payment: true }, orderBy: { paidAt: 'asc' }, take: 200,
  }));
  const orders = rows.map((o): BoardOrder => ({
    id: o.id, number: orderNo(o.number), status: o.status, type: o.type, name: o.name, phone: o.phone, address: o.type === 'DELIVERY' ? `${o.address}, ${o.zoneName}` : '', notes: o.notes, total: rand(o.totalCents),
    due: o.scheduledFor ? dayAndTime(o.scheduledFor) : '', paid: clock(o.paidAt!), waited: Math.max(0, Math.floor((now - o.paidAt!.getTime()) / 60_000)),
    lines: o.items.map((i) => ({ id: i.id, text: `${i.qty} ${i.name}`, extra: [...(i.options as { name: string }[]).map((x) => x.name), i.note].filter(Boolean).join(', ') })),
  }));
  return <Board orders={orders} canDecline={staff.role !== 'KITCHEN'} />;
}
