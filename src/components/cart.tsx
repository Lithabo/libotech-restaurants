'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Menu, MenuMeal } from '@/lib/menu';
import { MAX_QTY, priceLine } from '@/lib/pricing';

export type Line = { key: string; itemId: string; optionIds: string[]; qty: number; note: string };
export type PricedLine = Line & { item: MenuMeal; detail: string; unitCents: number; lineCents: number; problem: string | null };
type Mode = 'DELIVERY' | 'COLLECTION';
type Cart = {
  ready: boolean;
  lines: PricedLine[];
  count: number;
  subtotalCents: number;
  mode: Mode;
  setMode: (m: Mode) => void;
  add: (l: Omit<Line, 'key'>) => void;
  setQty: (key: string, qty: number) => void;
  replace: (lines: Omit<Line, 'key'>[]) => void;
  clear: () => void;
  /** The meal added a moment ago, so its button can say so. */
  just: string;
};
const Ctx = createContext<Cart | null>(null);
export const useCart = () => useContext(Ctx)!;

const keyOf = (l: Omit<Line, 'key'>) => [l.itemId, ...[...l.optionIds].sort(), l.note.trim()].join('|');
const merge = (lines: Line[], add: Omit<Line, 'key'>): Line[] => {
  const key = keyOf(add);
  return lines.some((l) => l.key === key)
    ? lines.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, l.qty + add.qty) } : l))
    : [...lines, { ...add, key }];
};

export function CartProvider({ shop, menu, modes, children }: { shop: string; menu: Menu; modes: Mode[]; children: React.ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [mode, setMode] = useState<Mode>(modes[0] ?? 'COLLECTION');
  const [ready, setReady] = useState(false);
  const [just, setJust] = useState('');
  useEffect(() => { if (!just) return; const t = setTimeout(() => setJust(''), 1300); return () => clearTimeout(t); }, [just, lines]);
  const store = `docket:${shop}`;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(store) ?? 'null') as { lines: Line[]; mode: Mode } | null;
      if (saved) {
        setLines(saved.lines);
        if (modes.includes(saved.mode)) setMode(saved.mode);
      }
    } catch { /* a blocked or damaged store just means an empty docket */ }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(store, JSON.stringify({ lines, mode })); } catch { /* still works for this visit */ }
  }, [lines, mode, ready, store]);

  const priced = useMemo(() => {
    const items = new Map(menu.flatMap((c) => c.items).map((i) => [i.id, i]));
    return lines.flatMap((l): PricedLine[] => {
      const item = items.get(l.itemId);
      if (!item) return [];
      try {
        const p = priceLine(item, l.optionIds, l.qty);
        return [{ ...l, item, ...p, detail: [...p.options.map((o) => o.name), l.note].filter(Boolean).join(', '), problem: null }];
      } catch (e) {
        return [{ ...l, item, unitCents: 0, lineCents: 0, detail: '', problem: (e as Error).message }];
      }
    });
  }, [lines, menu]);

  const add = useCallback((l: Omit<Line, 'key'>) => { setLines((x) => merge(x, l)); setJust(l.itemId); }, []);
  const setQty = useCallback((key: string, qty: number) => setLines((x) => (qty < 1 ? x.filter((l) => l.key !== key) : x.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)))), []);
  const replace = useCallback((ls: Omit<Line, 'key'>[]) => setLines(ls.reduce<Line[]>(merge, [])), []);
  const clear = useCallback(() => setLines([]), []);

  return (
    <Ctx.Provider value={{ ready, lines: priced, count: priced.reduce((t, l) => t + l.qty, 0), subtotalCents: priced.reduce((t, l) => t + l.lineCents, 0), mode, setMode, add, setQty, replace, clear, just }}>
      {children}
    </Ctx.Provider>
  );
}
