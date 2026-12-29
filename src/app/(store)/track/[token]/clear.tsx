'use client';
import { useEffect } from 'react';
import { useCart } from '@/components/cart';

/** Empties the docket once for each paid order, so a revisit does not wipe a new one. */
export function ClearCart() {
  const { ready, clear, keepUsual } = useCart();
  useEffect(() => {
    if (!ready) return;
    const key = `cleared:${location.pathname}`;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* clear anyway */ }
    keepUsual();
    clear();
  }, [ready, clear, keepUsual]);
  return null;
}
