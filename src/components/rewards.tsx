import Link from 'next/link';
import type { Tenant } from '@/lib/tenant';
import { rand } from '@/lib/format';

export function Rewards({ t, signedIn }: { t: Tenant; signedIn: boolean }) {
  return (
    <section id="rewards" aria-labelledby="rewards-h" className="grid scroll-mt-[var(--head)] bg-bar text-onbar lg:grid-cols-[1fr_minmax(320px,40%)]">
      <div data-reveal className="flex flex-col items-start gap-5 px-5 py-14 sm:px-8 lg:py-20 lg:pl-[max(48px,calc((100vw-1440px)/2+48px))]">
        <h2 id="rewards-h" className="shout shout-xl max-w-[11ch] text-balance">Every order pays you back</h2>
        <p className="max-w-[42ch] text-xl leading-snug font-semibold">You earn one point for every rand you spend on meals. Save up 1&nbsp;000 points and take {rand(1000 * t.pointValueCents)} off your next order.</p>
        <Link href="/account" className="btn min-h-15 bg-hot px-9 text-xl text-white hover:brightness-110">{signedIn ? 'See my points' : 'Start earning'}</Link>
      </div>
      <div className="tiles min-h-40" aria-hidden />
    </section>
  );
}
