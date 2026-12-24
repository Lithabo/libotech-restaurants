import 'server-only';
import { decrypt } from './crypto';
import { withTenant } from './db';

export async function paystackKeys(tenantId: string) {
  const s = await withTenant(tenantId, (tx) => tx.tenantSecret.findUnique({ where: { tenantId } }));
  return s?.paystackSecretEnc ? { secret: decrypt(s.paystackSecretEnc), webhook: s.paystackWebhookEnc ? decrypt(s.paystackWebhookEnc) : null } : null;
}

/** Practice payments use the same signed-message path as real ones, with this key. */
export const demoKeys = { secret: 'demo-secret', webhook: null };
