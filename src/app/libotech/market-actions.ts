'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { payDemo, startCheckout, voucherFor, type CheckoutInput, type CheckoutResult } from '@/lib/checkout';
import { db } from '@/lib/db';
import { anyKitchen, onMarket } from '@/lib/market';
import { loadMenu } from '@/lib/menu';
import { priceLine } from '@/lib/pricing';

const gone = { error: 'This kitchen is no longer on Takeaway Pro.' };
const find = async (slug: string) => { const t = await db.tenant.findUnique({ where: { slug: String(slug) } }); return t && onMarket(t) ? t : null; };

export async function marketCheckout(slug: string, input: CheckoutInput): Promise<CheckoutResult> {
  const t = await find(slug);
  return t ? startCheckout(t, input, { base: `/k/${t.slug}`, viaMarket: true }) : gone;
}
export async function marketVoucher(slug: string, code: string, who: string, subtotalCents: number) {
  const t = await find(slug);
  return t ? voucherFor(t, code, who, subtotalCents) : gone;
}
export async function marketPay(slug: string, form: FormData) {
  const t = await anyKitchen(slug);
  redirect(await payDemo(t, form, `/k/${t.slug}`));
}

const Baskets = z.array(z.object({ slug: z.string().max(60), lines: z.array(z.object({ itemId: z.string().max(40), optionIds: z.array(z.string().max(40)).max(40), qty: z.number().int() })).max(60) })).max(12);
export type BasketView = { slug: string; name: string; meals: { name: string; qty: number; detail: string; cents: number }[]; totalCents: number; changed: boolean };
/** What is in each kitchen's basket on this phone, at today's prices. */
export async function priceBaskets(input: z.input<typeof Baskets>): Promise<BasketView[]> {
  const p = Baskets.safeParse(input);
  if (!p.success) return [];
  const out = await Promise.all(p.data.map(async (b) => {
    const t = await find(b.slug);
    if (!t) return null;
    const items = new Map((await loadMenu(t.id)).flatMap((c) => c.items).map((i) => [i.id, i]));
    let changed = false;
    const meals = b.lines.flatMap((l) => {
      const item = items.get(l.itemId);
      try { if (!item) throw new Error('gone'); const x = priceLine(item, l.optionIds, l.qty); return [{ name: item.name, qty: l.qty, detail: x.options.map((o) => o.name).join(', '), cents: x.lineCents }]; } catch { changed = true; return []; }
    });
    return { slug: t.slug, name: t.name, meals, changed, totalCents: meals.reduce((a, m) => a + m.cents, 0) };
  }));
  return out.filter((b) => b !== null);
}
