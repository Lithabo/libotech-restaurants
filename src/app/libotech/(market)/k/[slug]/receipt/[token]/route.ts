import { anyKitchen } from '@/lib/market';
import { receiptPdf } from '@/lib/receipt';

export async function GET(_: Request, { params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params, pdf = await receiptPdf((await anyKitchen(slug)).id, token);
  if (!pdf) return new Response('No receipt yet', { status: 404 });
  return new Response(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="receipt.pdf"', 'Cache-Control': 'private, no-store' } });
}
