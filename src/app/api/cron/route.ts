import { db } from '@/lib/db';
import { sameText } from '@/lib/crypto';
import { processOutbox } from '@/lib/notify';
import { keepPractising } from '@/lib/practice';
import { releaseUnpaid } from '@/lib/orders';
import { receiptPdf } from '@/lib/receipt';
import { forgetPhones } from '@/lib/push';
import { remind, settle } from '@/lib/plan-pay';
import { queueSummary } from '@/lib/summary';
import { forgetChats } from '@/lib/whatsapp';

/** Run every minute: retries messages and releases checkouts nobody paid for. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !sameText(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) return new Response(null, { status: 401 });
  await db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
  let sent = 0;
  const failed: string[] = [];
  for (const { id, slug, ...look } of await db.tenant.findMany({ select: { id: true, slug: true, kind: true, theme: true } })) {
    try {
      await keepPractising({ id, slug, ...look });
      await releaseUnpaid(id);
      await forgetPhones(id);
      await forgetChats(id);
      await settle(id);
      await remind(id);
      await queueSummary(id);
      sent += await processOutbox(id, (t) => receiptPdf(id, t));
    } catch (e) { console.error(slug, e); failed.push(slug); }
  }
  return Response.json({ sent, failed }, { status: failed.length ? 500 : 200 });
}
