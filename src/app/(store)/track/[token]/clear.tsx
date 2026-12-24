'use client';
import { useEffect } from 'react';
import { useCart } from '@/components/cart';

/** Empties the docket once for each paid order, so a revisit does not wipe a new one. */
export function ClearCart() {
  const { ready, clear } = useCart();
  useEffect(() => {
    if (!ready) return;
    const key = `cleared:${location.pathname}`;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* clear anyway */ }
    clear();
  }, [ready, clear]);
  return null;
}
