import type { Shot } from '@/lib/people';
import type { Tenant } from '@/lib/tenant';

const Photo = ({ id, alt, sizes, className }: { id: string; alt: string; sizes: string; className: string }) => <img src={`/media/${id}`} srcSet={`/media/${id}?w=480 480w, /media/${id}?w=960 960w, /media/${id} 1200w`} sizes={sizes} alt={alt} loading="lazy" className={className} />;

export const hasAbout = (t: Tenant, shots: number) => !!(t.aboutText || t.aboutImageId || shots);

/** The people behind the kitchen. Nothing shows until the owner adds words, a photo or a person. */
export function About({ t, shots }: { t: Tenant; shots: Shot[] }) {
  if (!hasAbout(t, shots.length)) return null;
  const words = t.aboutText.split(/\n+/).filter(Boolean);
  const label = (p: Shot) => <><h3 className="title text-xl sm:text-2xl">{p.name}</h3>{p.role && <p className="text-lg text-muted">{p.role}</p>}</>;
  const pictures = shots.filter((p) => p.imageId), names = shots.filter((p) => !p.imageId);
  return (
    <section id="about" aria-labelledby="about-h" className="mx-auto max-w-[1440px] scroll-mt-[var(--head)] px-5 pt-14 text-ink sm:px-8 lg:px-12 lg:pt-20">
      <div className={`grid items-center gap-8 lg:gap-14 ${t.aboutImageId ? 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : ''}`}>
        <div data-reveal><h2 id="about-h" className="shout shout-lg text-balance">About us</h2>
          {words.length > 0 && <div className="flex max-w-[56ch] flex-col gap-4 pt-5 text-xl leading-relaxed">{words.map((w) => <p key={w}>{w}</p>)}</div>}</div>
        {t.aboutImageId && <div data-reveal="photo"><Photo id={t.aboutImageId} alt={`The people behind ${t.name}`} sizes="(max-width: 1024px) 100vw, 780px" className="h-auto w-full rounded-[var(--panel)]" /></div>}
      </div>
      {/* Photos share one height and keep their own shape, so nobody is cut out. */}
      {pictures.length > 0 && <ul className="flex flex-col gap-8 pt-8 sm:flex-row sm:gap-5 lg:gap-6">{pictures.map((p) => (
        <li key={p.id} data-reveal style={{ flex: `${p.ratio} 1 0%`, maxWidth: `${Math.round(p.ratio * 520)}px` }} className="min-w-0 max-sm:!max-w-none max-sm:!flex-none">
          <Photo id={p.imageId!} alt={p.name} sizes="(max-width: 640px) 100vw, 620px" className="mb-3.5 h-auto w-full rounded-[22px] bg-soft" />{label(p)}
        </li>))}</ul>}
      {names.length > 0 && <ul className="flex flex-wrap gap-x-12 gap-y-5 pt-9">{names.map((p) => <li key={p.id}>{label(p)}</li>)}</ul>}
    </section>
  );
}
