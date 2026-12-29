import Link from 'next/link';
import type { Tenant } from '@/lib/tenant';

export const cateringWords = (t: Tenant) => t.cateringText || 'Having a function? Tell us the date and how many people, and we will come back to you with a price.';

/** The invitation on the front page. The form has its own page. */
export function Catering({ t }: { t: Tenant }) {
  const img = t.cateringImageId;
  return (
    <section id="catering" aria-labelledby="catering-h" className={`inset-panel mt-6 grid scroll-mt-[var(--head)] overflow-hidden bg-soft text-ink ${img ? 'lg:grid-cols-2' : ''}`}>
      {img && <img src={`/media/${img}`} srcSet={`/media/${img}?w=480 480w, /media/${img}?w=960 960w, /media/${img} 1200w`} sizes="(max-width: 1024px) 100vw, 700px" alt="" loading="lazy" className="h-72 w-full object-cover sm:h-96 lg:h-full lg:max-h-[560px]" />}
      <div data-reveal className="flex flex-col items-start justify-center gap-5 px-6 py-11 sm:px-10 lg:px-[clamp(40px,5vw,80px)] lg:py-20">
        <h2 id="catering-h" className="shout shout-lg text-balance">Let us cater your function</h2>
        <p className="max-w-[44ch] text-xl leading-snug">{cateringWords(t)}</p>
        <Link href="/catering" className="btn btn-main min-h-15 px-9 text-xl">Ask for a price</Link>
      </div>
    </section>
  );
}
