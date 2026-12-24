import sharp from 'sharp';
import { withTenant } from '@/lib/db';
import { getTenant } from '@/lib/tenant';

// Smaller copies for phones. A fixed list, so nobody can ask for thousands of sizes.
const WIDTHS = [480, 960];

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, t] = await Promise.all([params, getTenant()]);
  const a = await withTenant(t.id, (tx) => tx.asset.findUnique({ where: { id } }));
  if (!a) return new Response('Not found', { status: 404 });
  const w = Number(new URL(req.url).searchParams.get('w'));
  const small = WIDTHS.includes(w);
  const bytes = small ? await sharp(a.bytes).resize({ width: w, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer() : a.bytes;
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': small ? 'image/webp' : a.mime, 'Cache-Control': 'public, max-age=31536000, immutable' } });
}
