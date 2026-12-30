import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PayButton } from '@/app/admin/(desk)/plan/pay';
import { practicePlanPay } from '@/app/admin/plan-actions';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { rand } from '@/lib/format';
import { payerOf } from '@/lib/plan-invoice';
import { platformKeys } from '@/lib/plan-pay';
import { demoMode } from '@/lib/tenant';

export const metadata = { title: 'Practice payment', robots: { index: false } };

export default async function PracticePlan({ params }: { params: Promise<{ ref: string }> }) {
  if (!demoMode() || platformKeys()) notFound();
  const { tenant } = await requireStaff('OWNER');
  const reference = (await params).ref;
  const p = await withTenant((await payerOf(tenant)).id, (tx) => tx.planPayment.findFirst({ where: { reference, status: 'PENDING' } }));
  if (!p?.amountCents) notFound();
  return (
    <main data-theme="desk" className="grid min-h-dvh place-items-center bg-soft p-4 text-ink"><div className="slip flex w-full max-w-md flex-col gap-5 rounded-ui p-8">
      <h1 className="title text-4xl">Practice payment</h1>
      <p className="text-lg">No real money moves. When Takeaway Pro connects Paystack, owners see Paystack&apos;s own secure page here.</p>
      <div className="flex flex-col gap-3">
        <PayButton act={practicePlanPay.bind(null, p.reference)}>Pay {rand(p.amountCents)}</PayButton>
        <Link href="/admin/plan" className="btn btn-line">Go back without paying</Link>
      </div>
    </div></main>
  );
}
