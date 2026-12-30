import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { payerOf, pdfResponse } from '@/lib/plan-invoice';
import { planInvoice } from '@/lib/plan-pay';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { tenant, staff } = await requireStaff('OWNER');
  const payer = await payerOf(tenant);
  // From another kitchen of the group, only for someone who also owns the first one.
  const mine = payer.id === tenant.id || (!!staff.email && (await withTenant(payer.id, (tx) => tx.staffUser.count({ where: { email: staff.email, role: 'OWNER', active: true } }))) > 0);
  return pdfResponse(mine ? await planInvoice(payer.id, (await params).id) : null);
}
