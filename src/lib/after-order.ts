import 'server-only';
import { after } from 'next/server';
import { processOutbox } from './notify';
import { receiptPdf } from './receipt';

/** Sends waiting messages once the page has responded, so nobody waits for WhatsApp or email. */
export function sendSoon(tenantId: string) {
  after(() => processOutbox(tenantId, (t) => receiptPdf(tenantId, t)).catch((e) => console.error('Messages will be retried', e)));
}
