import { withTenant } from '@/lib/db';
import { getTenant } from '@/lib/tenant';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, t] = await Promise.all([params, getTenant()]);
  const a = await withTenant(t.id, (tx) => tx.asset.findUnique({ where: { id } }));
  if (!a) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(a.bytes), { headers: { 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=31536000, immutable' } });
}
