import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isStopped } from '@/lib/billing';
import { getTenant } from '@/lib/tenant';
import { chatLines } from '@/lib/whatsapp';
import { FromChat } from './from-chat';

export const metadata = { title: 'Your WhatsApp order', robots: { index: false } };

/** The link the WhatsApp helper sends. It fills the docket and goes on to checkout. */
export default async function WhatsappOrder({ params }: { params: Promise<{ code: string }> }) {
  const t = await getTenant();
  if (isStopped(t)) redirect('/');
  const lines = await chatLines(t.id, (await params).code);
  if (lines?.length) return <FromChat lines={lines} />;
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-start justify-center gap-4 p-6">
      <h1 className="title text-4xl">This order link has expired</h1>
      <p className="text-lg">Go back to the chat and type done for a new one, or order here.</p>
      <Link href="/" className="btn btn-main">See the menu</Link>
    </main>
  );
}
