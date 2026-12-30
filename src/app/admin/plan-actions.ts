'use server';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { form, type Result } from '@/lib/form';
import { payerOf } from '@/lib/plan-invoice';
import { applyPlanPayment, platformKeys, startPlanPayment } from '@/lib/plan-pay';
import { demoMode, siteUrl } from '@/lib/tenant';

export async function payPlan(): Promise<Result & { url?: string }> {
  const { tenant, staff } = await requireStaff('OWNER');
  let url = '';
  const r = await form(async () => { url = await startPlanPayment(tenant, staff.email ?? tenant.email, await siteUrl()); return ''; }, false);
  return r.error ? r : { url };
}

/** The practice payment page, for trying it out without a card. It never works on a live site. */
export async function practicePlanPay(reference: string): Promise<Result & { url?: string }> {
  const { tenant } = await requireStaff('OWNER');
  const p = demoMode() && !platformKeys() && (await withTenant((await payerOf(tenant)).id, (tx) => tx.planPayment.findFirst({ where: { reference: String(reference), status: 'PENDING' } })));
  if (p && p.amountCents) await applyPlanPayment({ reference: p.reference, amount: p.amountCents, currency: 'ZAR' });
  return { url: '/admin/plan?paid=1' };
}
