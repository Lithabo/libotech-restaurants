import { receiptPdf } from '@/lib/receipt';
import { getTenant } from '@/lib/tenant';

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const t = await getTenant();
  const pdf = await receiptPdf(t.id, (await params).token);
  if (!pdf) return new Response('No receipt yet', { status: 404 });
  return new Response(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="receipt.pdf"`, 'Cache-Control': 'private, no-store' } });
}
