import { notFound, redirect } from 'next/navigation';
import { CateringForm } from './form';
import { cateringWords } from '@/components/catering';
import { isStopped } from '@/lib/billing';
import { local } from '@/lib/hours';
import { hasCatering } from '@/lib/shop';
import { getTenant } from '@/lib/tenant';

export const metadata = { title: 'Catering' };

export default async function CateringPage() {
  const t = await getTenant();
  if (isStopped(t)) redirect('/');
  if (!hasCatering(t)) notFound();
  return (
    <div className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-8 sm:px-8 lg:grid-cols-2 lg:gap-14 lg:py-14">
      <div className="flex flex-col gap-5"><h1 className="title text-5xl text-balance">Ask for a catering price</h1><p className="max-w-[48ch] text-xl leading-snug">{cateringWords(t)}</p>
        {t.cateringImageId && <img src={`/media/${t.cateringImageId}?w=960`} alt="" className="max-h-[420px] w-full rounded-[28px] object-cover max-lg:hidden" />}</div>
      <CateringForm shop={{ name: t.name, phone: t.phone, whatsapp: t.whatsapp }} today={local(new Date()).date} />
    </div>
  );
}
