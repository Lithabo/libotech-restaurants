'use client';
import { useEffect, useRef, useState } from 'react';

/** One tap glides to the top. Holding it scrolls up, faster and faster, until it is let go. */
export function ToTop() {
  const [show, setShow] = useState(false);
  const frame = useRef(0), wait = useRef<ReturnType<typeof setTimeout>>(undefined), held = useRef(false);
  useEffect(() => {
    const look = () => setShow(window.scrollY > window.innerHeight * 0.9);
    look();
    window.addEventListener('scroll', look, { passive: true });
    return () => { window.removeEventListener('scroll', look); clearTimeout(wait.current); cancelAnimationFrame(frame.current); };
  }, []);
  const stop = () => { clearTimeout(wait.current); cancelAnimationFrame(frame.current); };
  const press = () => {
    held.current = false;
    wait.current = setTimeout(() => {
      held.current = true;
      let speed = 5;
      const step = () => { speed = Math.min(46, speed * 1.018); window.scrollBy({ top: -speed, behavior: 'instant' }); if (window.scrollY > 0) frame.current = requestAnimationFrame(step); };
      step();
    }, 280);
  };
  const tap = () => { if (held.current) { held.current = false; return; } window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); };
  return (
    <button type="button" aria-label="Back to the top" hidden={!show} onPointerDown={press} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()} onClick={tap} className="press fixed right-4 bottom-24 z-20 grid size-13 touch-none place-items-center rounded-full bg-accent text-onaccent shadow-[0_10px_26px_-8px_rgb(0_0_0/0.5)] select-none [&[hidden]]:hidden lg:right-6 lg:bottom-6">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M11 18V4M5 10l6-6 6 6" /></svg>
    </button>
  );
}
