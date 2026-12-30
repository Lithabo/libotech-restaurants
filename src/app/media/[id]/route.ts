import { servePhoto } from '@/lib/photo';
import { getTenant } from '@/lib/tenant';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return servePhoto(await getTenant(), (await params).id, req);
}
