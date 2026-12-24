import { notFound } from 'next/navigation';
import { demoPay } from '@/app/(store)/actions';
import { withTenant } from '@/lib/db';
import { rand } from '@/lib/format';
import { demoMode, getTenant } from '@/lib/tenant';

export const metadata = { title: 'Practice payment' };

export default async function DemoPay({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ declined?: string }> }) {
  if (!demoMode()) notFound();
  const t = await getTenant();
  const reference = (await params).ref;
  const p = await withTenant(t.id, (tx) => tx.payment.findUnique({ where: { reference } }));
  if (!p || p.provider !== 'demo') notFound();
  return (
    <main className="grid min-h-dvh place-items-center bg-soft p-4 text-ink"><div className="slip flex w-full max-w-md flex-col gap-5 rounded-ui p-8">
      <h1 className="title text-4xl">Practice payment</h1>
      <p className="text-lg">No real money moves. When {t.name} connects Paystack, customers see Paystack&apos;s own secure page here.</p>
      {(await searchParams).declined && <p role="alert" className="font-bold text-alert">The card was declined. Nothing was charged. You can try again.</p>}
      <form action={demoPay} className="flex flex-col gap-3">
        <input type="hidden" name="reference" value={reference} />
        <button name="result" value="pay" className="btn btn-main min-h-14 text-lg">Pay {rand(p.amountCents)}</button>
        <button name="result" value="fail" className="btn btn-line">Pretend the card is declined</button>
      </form>
    </div></main>
  );
}
