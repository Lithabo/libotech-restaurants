import type { Tenant } from '@/lib/tenant';

/** One hero per theme. A new theme adds a case here and its colours in globals.css. */
export function Hero({ t }: { t: Tenant }) {
  const img = t.heroImageId ? `/media/${t.heroImageId}` : null;
  if (t.theme === 'wall') {
    const o = t.heroTitle.toLowerCase().indexOf('o');
    const swap = img && o > 0 && t.heroTitle.length <= 8;
    const size = `min(${(90 / Math.max(3.15, t.heroTitle.length * 0.85)).toFixed(1)}cqw, 340px)`;
    return (
      <section className="@container bg-hero px-4 pt-6 pb-8 text-onhero sm:px-8 lg:px-10">
        <h1 className="flex items-end justify-center font-display leading-[1.12] text-accent" style={{ fontSize: size, textShadow: '.01em .01em 0 #0b1e52,.02em .02em 0 #0b1e52,.03em .03em 0 #0b1e52' }}>
          {swap ? (
            <>
              <span className="sr-only">{t.heroTitle}</span>
              <span aria-hidden>{t.heroTitle.slice(0, o)}</span>
              <img src={img} alt="" fetchPriority="high" className="hero-drop relative z-1 mx-[-0.04em] mb-[0.2em] h-auto w-[1.12em] drop-shadow-[.04em_.03em_0_rgb(11_30_82/0.6)]" />
              <span aria-hidden className="relative z-2">{t.heroTitle.slice(o + 1)}</span>
            </>
          ) : t.heroTitle}
        </h1>
        <div className="flex flex-wrap items-center justify-between gap-5"><p className="max-w-md text-xl font-bold">{t.heroText}</p><a href="#menu" className="btn min-h-14 bg-surface px-8 text-lg text-ink">Start your order</a></div>
      </section>
    );
  }
  return (
    <section className="flex flex-wrap bg-hero text-onhero">
      <div className="flex flex-[1_1_340px] flex-col justify-center gap-6 px-4 py-10 sm:px-8 lg:px-10 lg:py-14">
        <h1 className="title text-[clamp(48px,6.4vw,92px)] leading-[0.92] tracking-[-0.035em] text-balance">{t.heroTitle}</h1>
        <p className="max-w-[36ch] text-xl leading-snug">{t.heroText}</p>
        <a href="#menu" className="btn btn-main min-h-14 self-start px-8 text-lg">Start your order</a>
      </div>
      {img && <img src={img} alt="" fetchPriority="high" className="h-[300px] w-full min-w-0 flex-[1_1_340px] object-cover object-[50%_78%] sm:h-[480px]" />}
    </section>
  );
}
