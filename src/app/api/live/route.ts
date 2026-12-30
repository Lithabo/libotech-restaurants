import { currentStaff } from '@/lib/auth';
import { notFound } from 'next/navigation';
import { db, withTenant } from '@/lib/db';
import { keepPractising } from '@/lib/practice';
import { getTenant } from '@/lib/tenant';

/** Tells an open page that something changed; the page then reloads its own data. */
export async function GET(req: Request) {
  const ask = new URL(req.url).searchParams, token = ask.get('order'), slug = ask.get('kitchen');
  // The shared site follows one order at a named kitchen. The secret order token is what lets it in.
  const tenant = token && slug ? ((await db.tenant.findUnique({ where: { slug } })) ?? notFound()) : await getTenant();
  if (!token && !(await currentStaff())) return new Response(null, { status: 401 });
  if (!token) await keepPractising(tenant);
  const version = () =>
    withTenant(tenant.id, async (tx) => {
      const a = await tx.order.aggregate({ where: token ? { token } : { OR: [{ paidAt: { not: null } }, { payment: { provider: 'onsite' } }] }, _max: { updatedAt: true }, _count: true });
      return `${a._count}:${a._max.updatedAt?.getTime() ?? 0}`;
    });
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(c) {
      let last = '';
      const stop = Date.now() + 50_000;
      try {
        c.enqueue(enc.encode('retry: 1500\n\n'));
        while (!req.signal.aborted && Date.now() < stop) {
          const v = await version();
          c.enqueue(enc.encode(v === last ? ': still here\n\n' : `data: ${v}\n\n`));
          last = v;
          await new Promise((r) => setTimeout(r, 2000));
        }
        c.close();
      } catch { /* the visitor left; the browser reconnects if not */ }
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
