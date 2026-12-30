'use client';
import { useEffect, useRef, useState } from 'react';

/** One tap glides to the top. Holding it scrolls up, faster and faster, until it is let go. */
export function ToTop() {
  const [show, setShow] = useState(false);
  const frame = useRef(0), wait = useRef<ReturnType<typeof setTimeout>>(undefined), held = useRef(false), busy = useRef(false);
  // The button stays put while it is moving the page. Hiding it halfway would let go of the finger on it.
  const look = () => setShow(busy.current || window.scrollY > window.innerHeight * 0.9);
  const stop = () => { clearTimeout(wait.current); cancelAnimationFrame(frame.current); busy.current = false; look(); };
  useEffect(() => {
    look();
    window.addEventListener('scroll', look, { passive: true });
    // Someone who scrolls for themselves takes over at once.
    window.addEventListener('wheel', stop, { passive: true });
    return () => { window.removeEventListener('scroll', look); window.removeEventListener('wheel', stop); clearTimeout(wait.current); cancelAnimationFrame(frame.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const to = (top: number) => window.scrollTo({ top, behavior: 'instant' });
  const press = () => {
    stop();
    held.current = false;
    wait.current = setTimeout(() => {
      held.current = busy.current = true;
      let speed = 5;
      const step = () => { speed = Math.min(46, speed * 1.018); to(window.scrollY - speed); if (window.scrollY > 0) frame.current = requestAnimationFrame(step); else stop(); };
      step();
    }, 280);
  };
  const tap = () => {
    if (held.current) { held.current = false; return; }
    const from = window.scrollY, start = performance.now();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return to(0);
    busy.current = true;
    const step = (now: number) => { const p = Math.min(1, Math.max(0, now - start) / 650); to(from * (1 - p) ** 3); if (p < 1) frame.current = requestAnimationFrame(step); else stop(); };
    frame.current = requestAnimationFrame(step);
  };
  return (
    <button type="button" aria-label="Back to the top" hidden={!show} onPointerDown={press} onPointerUp={stop} onPointerLeave={() => { clearTimeout(wait.current); if (held.current) stop(); }} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()} onClick={tap} className="press fixed right-4 bottom-24 z-20 grid size-13 touch-none place-items-center rounded-full bg-accent text-onaccent shadow-[0_10px_26px_-8px_rgb(0_0_0/0.5)] select-none [&[hidden]]:hidden lg:right-6 lg:bottom-6">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M11 18V4M5 10l6-6 6 6" /></svg>
    </button>
  );
}
