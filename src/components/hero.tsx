import type { Tenant } from '@/lib/tenant';

/** One hero per theme. A new theme adds a case here and its colours in globals.css. */
export function Hero({ t }: { t: Tenant }) {
  const img = t.heroImageId ? `/media/${t.heroImageId}` : null;
  if (t.theme === 'wall') {
    const o = t.heroTitle.toLowerCase().indexOf('o');
    const swap = img && o > 0 && t.heroTitle.length <= 8;
    const size = `min(${(86 / Math.max(3.15, t.heroTitle.length * 0.85)).toFixed(1)}cqw, 330px)`;
    return (
      <section className="@container bg-hero pt-8 pb-10 text-onhero">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
          <h1 className="flex items-end justify-center font-display leading-[1.12] text-accent" style={{ fontSize: size, textShadow: '.01em .01em 0 #0b1e52,.02em .02em 0 #0b1e52,.03em .03em 0 #0b1e52' }}>
            {swap ? (
              <>
                <span className="sr-only">{t.heroTitle}</span>
                <span aria-hidden>{t.heroTitle.slice(0, o)}</span>
                <img src={img} alt="" fetchPriority="high" className="relative z-1 mx-[-0.04em] mb-[0.2em] h-auto w-[1.12em] drop-shadow-[.04em_.03em_0_rgb(11_30_82/0.6)]" />
                <span aria-hidden className="relative z-2">{t.heroTitle.slice(o + 1)}</span>
              </>
            ) : t.heroTitle}
          </h1>
          <div className="flex flex-wrap items-center justify-between gap-6"><p className="max-w-md text-xl leading-snug font-semibold">{t.heroText}</p><a href="#menu" className="btn min-h-14 bg-accent px-9 text-lg text-onaccent hover:brightness-105">Order now</a></div>
        </div>
      </section>
    );
  }
  return (
    <section className="relative isolate flex min-h-[600px] items-end overflow-hidden bg-hero text-onhero sm:items-center">
      {img && <img src={img} srcSet={`${img}?w=960 960w, ${img} 2000w`} sizes="(max-width: 640px) 480px, 100vw" alt="" fetchPriority="high" className="absolute inset-x-0 top-0 -z-10 h-[370px] w-full object-cover object-[84%_50%] sm:h-full sm:object-[78%_50%]" />}
      {/* Keeps the words readable over any photo a restaurant uploads. */}
      {img && <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(12_21_18)_40%,rgb(12_21_18/0.72)_52%,rgb(12_21_18/0)_70%)] sm:bg-[linear-gradient(to_right,rgb(12_21_18/0.92)_18%,rgb(12_21_18/0.62)_44%,rgb(12_21_18/0)_72%)]" />}
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-5 px-5 pt-10 pb-8 sm:gap-6 sm:px-8 lg:px-12">
        <h1 className="title sm:max-w-[10ch] text-[clamp(42px,6.2vw,88px)] leading-[0.96] tracking-[-0.035em] text-balance">{t.heroTitle}</h1>
        <p className="max-w-[40ch] text-lg leading-relaxed sm:text-xl">{t.heroText}</p>
        <div className="flex flex-wrap gap-3"><a href="#menu" className="btn min-h-14 flex-1 bg-white px-6 text-lg sm:flex-none sm:px-9 text-[#17211d] hover:brightness-95">Order now</a><a href="#visit" className="btn btn-line min-h-14 flex-1 px-6 text-lg sm:flex-none">Visit us</a></div>
      </div>
    </section>
  );
}
