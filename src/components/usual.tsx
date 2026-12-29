'use client';
import { useRouter } from 'next/navigation';
import { rand } from '@/lib/format';
import { useCart } from './cart';

/** One tap to repeat the last order paid for on this phone. No sign-in needed. */
export function Usual() {
  const { usual, lines, add, replace } = useCart();
  const router = useRouter();
  if (!usual.length) return null;
  const again = () => { if (lines.length) usual.forEach(add); else replace(usual); router.push('/checkout'); };
  return (
    <section aria-labelledby="usual-h" className="mx-5 mb-9 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[22px] bg-soft p-5 text-ink sm:mx-8 sm:px-7 lg:mx-0">
      <div className="max-w-[52ch] text-lg"><h2 id="usual-h" className="text-xl font-bold">Your usual?</h2><p>{usual.map((l) => `${l.qty} ${l.item.name}`).join(', ')}</p></div>
      <button type="button" onClick={again} className="btn btn-main">Order it again, {rand(usual.reduce((t, l) => t + l.lineCents, 0))}</button>
    </section>
  );
}
