'use client';
import { useEffect } from 'react';

export type KeptOrder = { slug: string; kitchen: string; token: string; number: number; at: string; totalCents: number };
const KEY = 'takeaway-pro:orders';
export const keptOrders = (): KeptOrder[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as KeptOrder[]; } catch { return []; } };

/** Remembers a paid order on this phone, so people can find it again without an account. */
export function KeepOrder({ order }: { order: KeptOrder }) {
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify([order, ...keptOrders().filter((o) => o.token !== order.token)].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30))); } catch { /* the page itself still works */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.token]);
  return null;
}
