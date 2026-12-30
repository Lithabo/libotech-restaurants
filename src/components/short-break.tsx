import { Logo } from './logo';
import { Phone, Social } from './social';
import type { Tenant } from '@/lib/tenant';

/** What customers see while a kitchen is paused. It never says why. */
export function ShortBreak({ t }: { t: Tenant }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-hero px-5 py-14 text-onhero">
      {t.heroImageId && <><img src={`/media/${t.heroImageId}?w=1600`} alt="" className="absolute inset-0 size-full object-cover" /><span aria-hidden className="absolute inset-0 bg-black/65" /></>}
      <div className={`relative flex max-w-xl flex-col items-center gap-6 text-center ${t.heroImageId ? 'text-white' : ''}`}>
        <Logo t={t} big />
        <h1 className="title text-5xl text-balance sm:text-6xl">This kitchen is taking a short break</h1>
        <p className="text-xl">You can&apos;t order online right now. Please come back soon.</p>
        <div className="flex flex-wrap justify-center gap-3">
          {t.phone && <a href={`tel:${t.phone.replace(/\s/g, '')}`} className="btn bg-accent text-onaccent"><Phone />Call us</a>}
          <Social t={t} className="btn border-2 border-current" />
        </div>
      </div>
    </div>
  );
}
