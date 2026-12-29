import Link from 'next/link';
import type { Tenant } from '@/lib/tenant';
import { rand } from '@/lib/format';
import { nth } from '@/lib/meal-card';

export function Rewards({ t, signedIn }: { t: Tenant; signedIn: boolean }) {
  const every = t.freeMealEvery > 1 ? t.freeMealEvery : 0;
  return (
    <section id="rewards" aria-labelledby="rewards-h" className="inset-panel mt-6 grid scroll-mt-[var(--head)] bg-bar text-onbar lg:grid-cols-[1fr_minmax(320px,40%)]">
      <div data-reveal className="flex flex-col items-start gap-5 px-6 py-12 lg:py-20 lg:pl-[clamp(32px,5vw,72px)]">
        <h2 id="rewards-h" className="shout shout-xl max-w-[11ch] text-balance">{every ? `Your ${nth(every)} order: a meal on us` : 'Every order pays you back'}</h2>
        {every > 0 && <p className="max-w-[42ch] text-xl leading-snug font-semibold">Order {every - 1} times, and on the next order your biggest meal is free, up to {rand(t.freeMealMaxCents)}.</p>}
        {t.pointValueCents > 0 && <p className="max-w-[42ch] text-xl leading-snug font-semibold">You earn one point for every rand you spend on meals. Save up 1&nbsp;000 points and take {rand(1000 * t.pointValueCents)} off your next order.</p>}
        <Link href="/account" className="btn order-cta min-h-15 px-9 text-xl hover:brightness-110">{signedIn ? (every ? 'See my card' : 'See my points') : 'Start earning'}</Link>
      </div>
      <div className="discs" aria-hidden>{t.logoImageId && <img src={`/media/${t.logoImageId}`} alt="" loading="lazy" />}</div>
    </section>
  );
}
