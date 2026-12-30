'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Menu, MenuMeal } from '@/lib/menu';
import { MAX_QTY, priceLine } from '@/lib/pricing';
import { choose, type Suggest } from '@/lib/suggest';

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
  /** The last order paid for on this phone, without anything that is sold out or gone. */
  usual: PricedLine[];
  keepUsual: () => void;
  /** The meal added a moment ago, so its button can say so. */
  just: string;
  /** Meals to offer beside this docket. */
  ideas: MenuMeal[];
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

const price = (lines: Line[], items: Map<string, MenuMeal>) => lines.flatMap((l): PricedLine[] => {
  const item = items.get(l.itemId);
  if (!item) return [];
  try {
    const p = priceLine(item, l.optionIds, l.qty);
    return [{ ...l, item, ...p, detail: [...p.options.map((o) => o.name), l.note].filter(Boolean).join(', '), problem: null }];
  } catch (e) {
    return [{ ...l, item, unitCents: 0, lineCents: 0, detail: '', problem: (e as Error).message }];
  }
});

export function CartProvider({ shop, menu, modes, suggest, children }: { shop: string; menu: Menu; modes: Mode[]; suggest?: Suggest; children: React.ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [last, setLast] = useState<Line[]>([]);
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
      setLast(JSON.parse(localStorage.getItem(`usual:${shop}`) ?? '[]') as Line[]);
    } catch { /* a blocked or damaged store just means an empty docket */ }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(store, JSON.stringify({ lines, mode })); } catch { /* still works for this visit */ }
  }, [lines, mode, ready, store]);

  const items = useMemo(() => new Map(menu.flatMap((c) => c.items).map((i) => [i.id, i])), [menu]);
  const priced = useMemo(() => price(lines, items), [lines, items]);
  const usual = useMemo(() => price(last, items).filter((l) => !l.problem), [last, items]);
  const ideas = useMemo(() => {
    if (!suggest) return [];
    const meals = menu.flatMap((c) => c.items.map((i) => ({ id: i.id, available: i.available, section: c.id })));
    return choose(lines.map((l) => l.itemId).filter((id) => items.has(id)), meals, suggest, last.map((l) => l.itemId)).map((id) => items.get(id)!);
  }, [suggest, menu, items, lines, last]);
  const keepUsual = useCallback(() => { if (lines.length) { try { localStorage.setItem(`usual:${shop}`, JSON.stringify(lines)); } catch { /* nothing to repeat next time */ } setLast(lines); } }, [lines, shop]);

  const add = useCallback(({ itemId, optionIds, qty, note }: Omit<Line, 'key'>) => { const l = { itemId, optionIds, qty, note }; setLines((x) => merge(x, l)); setJust(l.itemId); }, []);
  const setQty = useCallback((key: string, qty: number) => setLines((x) => (qty < 1 ? x.filter((l) => l.key !== key) : x.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)))), []);
  const replace = useCallback((ls: Omit<Line, 'key'>[]) => setLines(ls.map(({ itemId, optionIds, qty, note }) => ({ itemId, optionIds, qty, note })).reduce<Line[]>(merge, [])), []);
  const clear = useCallback(() => setLines([]), []);

  return (
    <Ctx.Provider value={{ ready, lines: priced, count: priced.reduce((t, l) => t + l.qty, 0), subtotalCents: priced.reduce((t, l) => t + l.lineCents, 0), mode, setMode, add, setQty, replace, clear, just, usual, keepUsual, ideas }}>
      {children}
    </Ctx.Provider>
  );
}
