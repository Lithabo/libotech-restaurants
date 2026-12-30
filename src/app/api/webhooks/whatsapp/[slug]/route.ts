import { sameText } from '@/lib/crypto';
import { db } from '@/lib/db';
import { receiveWhatsapp, verifyToken } from '@/lib/whatsapp';

type Ctx = { params: Promise<{ slug: string }> };
/** Meta opens this once to check the address, and expects its own number back. */
export async function GET(req: Request, { params }: Ctx) {
  const q = new URL(req.url).searchParams, t = await db.tenant.findUnique({ where: { slug: (await params).slug } });
  if (!t || q.get('hub.mode') !== 'subscribe' || !sameText(q.get('hub.verify_token') ?? '', verifyToken(t.id))) return new Response(null, { status: 403 });
  return new Response(q.get('hub.challenge') ?? '', { headers: { 'Content-Type': 'text/plain' } });
}
export async function POST(req: Request, { params }: Ctx) {
  return new Response(null, { status: await receiveWhatsapp((await params).slug, await req.text(), req.headers.get('x-hub-signature-256')) });
}
