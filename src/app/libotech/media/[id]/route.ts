import { db } from '@/lib/db';
import { servePhoto } from '@/lib/photo';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, [t] = await db.$queryRaw<{ id: string; slug: string }[]>`SELECT * FROM market_photo(${id})`;
  return t ? servePhoto(t, id, req) : new Response('Not found', { status: 404 });
}
