import { db } from '@/lib/db';
import { paystackKeys } from '@/lib/keys';
import { receivePaystack } from '@/lib/webhook';

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const tenant = await db.tenant.findUnique({ where: { slug: (await params).slug } });
  const keys = tenant && (await paystackKeys(tenant.id));
  if (!tenant || !keys) return new Response(null, { status: 404 });
  return new Response(null, { status: await receivePaystack(tenant.id, await req.text(), req.headers, keys) });
}
