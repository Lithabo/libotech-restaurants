import { db } from '@/lib/db';
import { payerOf, pdfResponse } from '@/lib/plan-invoice';
import { planInvoice } from '@/lib/plan-pay';
import { requireAdmin } from '@/lib/platform';

export async function GET(_: Request, { params }: { params: Promise<{ id: string; invoice: string }> }) {
  await requireAdmin();
  const { id, invoice } = await params, t = await db.tenant.findUnique({ where: { id }, select: { id: true, groupId: true } });
  return pdfResponse(t && (await planInvoice((await payerOf(t)).id, invoice)));
}
