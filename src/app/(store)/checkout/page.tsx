import { CheckoutForm } from './form';
import { currentCustomer } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { clock, dayAndTime } from '@/lib/format';
import { local, openUntil, slots } from '@/lib/hours';
import { pointsBalance } from '@/lib/orders';
import { getTenant } from '@/lib/tenant';

export const metadata = { title: 'Checkout' };

export default async function Checkout() {
  const [t, customer] = await Promise.all([getTenant(), currentCustomer()]);
  const now = new Date();
  const d = await withTenant(t.id, async (tx) => ({
    hours: await tx.openingHours.findMany(), special: await tx.specialHours.findMany(), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }),
    points: customer ? await pointsBalance(tx, customer.id) : 0,
    last: customer ? await tx.order.findFirst({ where: { customerId: customer.id, type: 'DELIVERY', paidAt: { not: null } }, orderBy: { paidAt: 'desc' } }) : null,
  }));
  const today = local(now).date;
  const times = (lead: number) => slots(now, d.hours, d.special, lead).map((s) => ({ iso: s.toISOString(), day: local(s).date === today ? 'Today' : dayAndTime(s).split(', ').slice(0, -1).join(', '), time: clock(s) }));
  return (
    <CheckoutForm
      shop={{ paused: t.paused, delivery: t.deliveryEnabled, collection: t.collectionEnabled, address: t.address, prep: t.prepMinutes, pointValueCents: t.pointValueCents, vatRateBp: t.vatRateBp, minOrderCents: t.minOrderCents, vat: !!t.vatNumber, openNow: !!openUntil(now, d.hours, d.special) }}
      zones={d.zones.map((z) => ({ id: z.id, name: z.name, feeCents: z.feeCents, minutes: z.minutes, times: times(t.prepMinutes + z.minutes) }))}
      collectTimes={times(t.prepMinutes)}
      me={customer ? { name: customer.name, email: customer.email, phone: customer.phone, points: d.points, address: d.last?.address ?? '', zone: d.zones.find((z) => z.name === d.last?.zoneName)?.id ?? '' } : null}
    />
  );
}
