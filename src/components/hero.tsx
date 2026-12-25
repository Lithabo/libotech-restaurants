import { Fragment } from 'react';
import type { Tenant } from '@/lib/tenant';

/** Each word rises out of its own line, one just after the other. */
const Words = ({ text }: { text: string }) => text.split(' ').map((w, i) => <Fragment key={i}><span className="word"><span style={{ '--i': i } as React.CSSProperties}>{w}</span></span>{' '}</Fragment>);

/** One hero per theme. A new theme adds a case here and its colours in globals.css. */
export function Hero({ t }: { t: Tenant }) {
  const img = t.heroImageId ? `/media/${t.heroImageId}` : null;
  if (t.theme === 'wall') {
    const o = t.heroTitle.toLowerCase().indexOf('o');
    const swap = img && o > 0 && t.heroTitle.length <= 8;
    const size = `min(${(88 / Math.max(3.15, t.heroTitle.length * 0.85)).toFixed(1)}cqw, max(170px, 44vh), 400px)`;
    return (
      <section className="hero-root rays @container relative isolate overflow-hidden bg-hero text-onhero">
        <div className="mx-auto max-w-[1440px] px-5 pt-14 pb-10 sm:px-8 lg:px-12 lg:pt-24">
          <h1 className="flex items-end justify-center font-display leading-[1.12] text-accent" style={{ fontSize: size, textShadow: '.01em .01em 0 #0b1e52,.02em .02em 0 #0b1e52,.03em .03em 0 #0b1e52,.04em .04em 0 #0b1e52' }}>
            {swap ? (
              <>
                <span className="sr-only">{t.heroTitle}</span>
                <span aria-hidden className="hero-left">{t.heroTitle.slice(0, o)}</span>
                <img src={img} alt="" fetchPriority="high" className="hero-drop relative z-1 mx-[-0.04em] mb-[0.2em] h-auto w-[1.12em] drop-shadow-[.04em_.03em_0_rgb(11_30_82/0.6)]" />
                <span aria-hidden className="hero-right relative z-2">{t.heroTitle.slice(o + 1)}</span>
              </>
            ) : t.heroTitle}
          </h1>
          <div className="hero-up flex flex-col items-center gap-6 text-center"><p className="max-w-[34ch] rounded-ui bg-foot px-5 py-3 text-xl leading-snug font-bold sm:text-2xl">{t.heroText}</p><div className="flex w-full max-w-md gap-3"><a href="#menu" className="btn min-h-15 flex-1 bg-accent px-6 text-xl text-onaccent hover:brightness-105">Order now</a><a href="#visit" className="btn min-h-15 flex-1 bg-white px-6 text-xl text-ink hover:brightness-95">Visit us</a></div></div>
        </div>
        <div className="band" aria-hidden />
      </section>
    );
  }
  return (
    <section className="hero-root relative isolate bg-hero text-onhero">
      <div className="relative flex min-h-[680px] items-end overflow-hidden sm:items-center lg:min-h-[min(760px,calc(100dvh-170px))]">
        {img && <div className="hero-photo absolute inset-x-0 top-0 -z-10 h-[380px] sm:h-full"><img src={img} srcSet={`${img}?w=960 960w, ${img} 2000w`} sizes="(max-width: 640px) 480px, 100vw" alt="" fetchPriority="high" className="hero-drift h-full w-full object-cover object-[72%_50%] sm:object-[72%_70%]" /></div>}
        {/* Keeps the words readable over any photo a restaurant uploads. */}
        {img && <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(10_31_24)_46%,rgb(10_31_24/0.5)_54%,rgb(10_31_24/0)_64%)] sm:bg-[linear-gradient(to_right,rgb(7_26_19/0.88)_12%,rgb(7_26_19/0.5)_38%,rgb(7_26_19/0)_58%)]" />}
        <div className="mx-auto flex w-full max-w-[1440px] flex-col px-5 pt-10 pb-7 max-sm:gap-4 sm:gap-7 sm:pb-9 sm:px-8 lg:px-12">
          <h1 className="shout sm:max-w-[9ch] text-[clamp(68px,min(10.4vw,15.5vh),172px)] text-balance"><Words text={t.heroTitle} /></h1>
          <p className="hero-up max-w-[34ch] text-xl leading-snug font-semibold sm:text-2xl">{t.heroText}</p>
          <div className="hero-up [--at:1] flex gap-3"><a href="#menu" className="btn min-h-15 flex-1 bg-accent px-6 text-xl text-onaccent hover:brightness-105 sm:flex-none sm:px-11">Order now</a><a href="#visit" className="btn btn-line min-h-15 flex-1 px-6 text-xl sm:flex-none sm:px-9">Visit us</a></div>
        </div>
      </div>
      <div className="band" aria-hidden />
    </section>
  );
}
