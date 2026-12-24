import 'server-only';
import { sendSoon } from './after-order';
import { confirmPayment } from './orders';
import { signatureOk } from './paystack';

/** Shared by real Paystack messages and practice payments. Returns an HTTP status. */
export async function receivePaystack(tenantId: string, raw: string, headers: Headers, keys: { secret: string; webhook: string | null }): Promise<number> {
  if (!signatureOk(raw, headers, keys)) return 401;
  let body: { event?: string; data?: { id?: number | string; reference?: string; amount?: number; currency?: string } };
  try { body = JSON.parse(raw); } catch { return 400; }
  const d = body.data;
  if (body.event !== 'charge.success' || !d?.reference || typeof d.amount !== 'number' || !d.currency) return 200;
  const result = await confirmPayment(tenantId, { reference: d.reference, amount: d.amount, currency: d.currency, eventKey: `charge:${d.id}` });
  if (result === 'confirmed') sendSoon(tenantId);
  if (result === 'mismatch' || result === 'unknown') console.warn(`Paystack message not applied: ${result} ${d.reference}`);
  return 200;
}
