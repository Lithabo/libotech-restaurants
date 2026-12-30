import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KitchenDetail } from '../../../detail';
import { line } from '../../../lines';
import { standing } from '@/lib/billing';
import { withTenant } from '@/lib/db';
import { dayAndTime, longDate, rand } from '@/lib/format';
import { accountOf, invoicesOf, invoiceState, openInvoice } from '@/lib/plan-invoice';
import { addressOf, allKitchens, requireAdmin } from '@/lib/platform';
import { sales } from '@/lib/sales';

export default async function Kitchen({ params }: { params: Promise<{ id: string }> }) {
  const { session } = await requireAdmin();
  const { id } = await params;
  const row = (await allKitchens(session)).find((k) => k.id === id) ?? notFound();
  const account = row.state === 'PENDING' ? [] : await accountOf(row);
  // From the first reminder on, the invoice is there to compare with the bank statement.
  if (!['none', 'ok'].includes(standing(row).stage)) await openInvoice(row);
  const invoices = account.length ? await invoicesOf(account[0]!.id) : [];
  const more = await withTenant(row.id, async (tx) => {
    const t = await tx.tenant.findUniqueOrThrow({ where: { id: row.id }, select: { theme: true, logoImageId: true, heroImageId: true, deliveryEnabled: true } });
    const owner = await tx.staffUser.findFirst({ where: { role: 'OWNER', email: { not: null } }, orderBy: [{ active: 'desc' }, { name: 'asc' }], select: { email: true } });
    const secret = await tx.tenantSecret.findUnique({ where: { tenantId: row.id }, select: { paystackSecretEnc: true } });
    const zones = await tx.deliveryZone.count(), ever = await tx.order.count({ where: { paidAt: { not: null } } });
    const month = await sales(tx, 'month');
    const log = await tx.auditLog.findMany({ orderBy: { at: 'desc' }, take: 8 });
    return {
      together: account.length > 1 ? account.map((a) => a.name).join(', ') : '',
      invoices: invoices.slice(0, 6).map((i) => ({ id: i.id, number: i.number, amount: rand(i.amountCents), due: longDate(i.dueAt), state: invoiceState(i).label, open: !i.paidAt })),
      theme: t.theme, signIn: owner?.email ?? '',
      steps: [['Menu added', Number(row.meals) > 0], ['Logo added', !!t.logoImageId], ...(t.deliveryEnabled ? [['Delivery areas set', zones > 0]] : []), ['Online payments connected', !!secret?.paystackSecretEnc], ['Ordering switched on', row.state === 'ACTIVE'], ['First order taken', ever > 0]] as [string, boolean][],
      bars: month.bars, meals: month.meals.map((x) => ({ name: x.name, n: Number(x.n) })),
      log: log.map((x) => ({ id: x.id, when: dayAndTime(x.at), who: x.actor, what: x.detail ? `${x.action}: ${x.detail}` : x.action })),
    };
  });
  return <><p className="mx-auto max-w-6xl"><Link href="/control/kitchens" className="mb-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">All kitchens</Link></p><KitchenDetail k={line(row, await addressOf(row.host))} more={more} /></>;
}
