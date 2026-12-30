import { signatureOk } from '@/lib/paystack';
import { applyPlanPayment, platformKeys } from '@/lib/plan-pay';

/** Paystack tells us here that a kitchen paid for its plan. This is Takeaway Pro's own account, not a kitchen's. */
export async function POST(req: Request) {
  const keys = platformKeys();
  if (!keys) return new Response(null, { status: 404 });
  const raw = await req.text();
  if (!signatureOk(raw, req.headers, keys)) return new Response(null, { status: 401 });
  let body: { event?: string; data?: { reference?: string; amount?: number; currency?: string } };
  try { body = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
  const d = body.data;
  if (body.event === 'charge.success' && d?.reference?.startsWith('plan-') && Number.isInteger(d.amount) && d.currency) await applyPlanPayment({ reference: d.reference, amount: d.amount!, currency: d.currency });
  return new Response(null, { status: 200 });
}
