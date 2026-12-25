'use client';
import { useEffect, useLayoutEffect, useRef, ViewTransition } from 'react';
import { rand } from '@/lib/format';

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Wraps each page: the old one fades out while the new one rises in. The header stays where it is. */
export function PageMotion({ children }: { children: React.ReactNode }) {
  return <ViewTransition enter="page" exit="page" default="none"><div className="min-h-[calc(100dvh-var(--head))] bg-page">{children}</div></ViewTransition>;
}

/**
 * Brings in anything marked data-reveal as it scrolls into view.
 * Only things below the screen are ever hidden, and only once this script runs,
 * so nothing stays invisible on a slow phone or with scripts off.
 */
export function Reveal() {
  useEffect(() => {
    // The front page entrance plays once per visit, not every time someone comes back to it.
    const played = setTimeout(() => { document.documentElement.dataset.seen = ''; }, 1600);
    if (still()) return () => clearTimeout(played);
    const show = (el: HTMLElement, i: number) => {
      io.unobserve(el);
      el.style.setProperty('--wait', `${Math.min(i, 5) * 70}ms`);
      el.dataset.state = 'in';
      setTimeout(() => { el.dataset.state = 'done'; el.style.removeProperty('--wait'); }, 1100);
    };
    const io = new IntersectionObserver((es) => es.filter((e) => e.isIntersecting).forEach((e, i) => {
      show(e.target as HTMLElement, i);
      // Cards further along a sideways row come in with the first ones, so a swipe never meets a gap.
      for (const next of e.target.parentElement!.children) if (next instanceof HTMLElement && next.dataset.state === 'wait' && next.getBoundingClientRect().left >= window.innerWidth) show(next, i + 1);
    }), { rootMargin: '100000px 0px -7% 0px' });
    const scan = () => document.querySelectorAll<HTMLElement>('[data-reveal]:not([data-state])').forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.96) { el.dataset.state = 'done'; return; }
      el.dataset.state = 'wait';
      io.observe(el);
    });
    let frame = 0;
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(scan); };
    const watch = new MutationObserver(later);
    watch.observe(document.body, { childList: true, subtree: true });
    scan();
    return () => { clearTimeout(played); cancelAnimationFrame(frame); watch.disconnect(); io.disconnect(); };
  }, []);
  return null;
}

/** A marker that glides to the current link. Sits inside a positioned nav. */
export function Ink({ on, className }: { on: unknown; className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current!, nav = bar.parentElement!;
    const place = () => {
      const a = nav.querySelector<HTMLElement>('[aria-current]');
      bar.style.opacity = a ? '1' : '0';
      if (a) bar.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth / 100})`;
    };
    place();
    const frame = requestAnimationFrame(() => { bar.dataset.ready = ''; });
    const size = new ResizeObserver(place);
    size.observe(nav);
    return () => { cancelAnimationFrame(frame); size.disconnect(); };
  }, [on]);
  return <span ref={ref} aria-hidden className={`ink ${className}`} />;
}

/** A total that counts from the last figure to the new one. Screen readers only hear the real figure. */
export function Count({ value, money }: { value: number; money?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef<number | null>(null);
  const text = (n: number) => (money ? rand(Math.round(n / 100) * 100) : String(Math.round(n)));
  useLayoutEffect(() => {
    const from = last.current ?? value * 0.8;
    last.current = value;
    const el = ref.current!;
    if (still() || from === value) { el.textContent = text(value); return; }
    let frame = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, now - t0) / 650);
      el.textContent = text(from + (value - from) * (1 - (1 - p) ** 4));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    step(t0);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <><span className="sr-only">{text(value)}</span><span ref={ref} aria-hidden>{text(value)}</span></>;
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" className="skeleton mx-auto flex min-h-dvh max-w-6xl flex-col gap-5 px-4 py-8 sm:px-8">
      <span className="sr-only">Loading</span>
      <i className="h-11 w-56" />{Array.from({ length: rows }, (_, i) => <i key={i} className="h-24 w-full" />)}
    </div>
  );
}
