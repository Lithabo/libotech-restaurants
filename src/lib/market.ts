import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { db } from './db';
import { clock } from './format';
import { openUntil, type Hours, type Special } from './hours';
import { demoMode, type Tenant } from './tenant';

/** The shared Takeaway Pro site, where people order from every kitchen that LiboTech has switched on. */
type Zone = { name: string; feeCents: number; minutes: number };
type Row = { id: string; slug: string; name: string; kind: string; address: string; photo: string | null; logo: string | null; paused: boolean; delivery: boolean; collection: boolean; prep: number; payable: boolean; counter: boolean; door: boolean; sold: bigint; hours: Hours[]; special: Special[]; zones: Zone[] };
export type MarketKitchen = { slug: string; name: string; kind: string; address: string; photo: string | null; open: boolean; status: string; zones: Zone[]; delivers: boolean; collects: boolean; prep: number; pay: string };
export type MarketMeal = { id: string; name: string; description: string; priceCents: number; imageId: string | null; slug: string; kitchen: string };

/** Open kitchens first, then the busiest. */
export const marketKitchens = cache(async (): Promise<MarketKitchen[]> => {
  const rows = await db.$queryRaw<Row[]>`SELECT * FROM market_kitchens()`, now = new Date();
  return rows
    .map((r) => {
      const until = openUntil(now, r.hours, r.special), end = until && (clock(until) === '00:00' ? 'midnight' : clock(until)), online = r.payable || demoMode(), inPerson = (r.delivery && r.door) || (r.collection && r.counter), pays = online || inPerson, open = !!until && !r.paused && pays;
      return { sold: Number(r.sold), slug: r.slug, name: r.name, kind: r.kind, address: r.address, photo: r.photo, open, prep: r.prep, zones: r.zones, delivers: r.delivery && r.zones.length > 0, collects: r.collection, pay: !pays ? '' : !inPerson ? 'Pay online' : `Pay ${online ? 'online or ' : ''}${r.delivery && r.door ? 'when it arrives' : 'when you collect'}`, status: !pays ? 'Orders by phone' : r.paused ? 'Orders are paused' : until ? `Open until ${end}` : 'Closed now' };
    })
    .sort((a, b) => Number(b.open) - Number(a.open) || b.sold - a.sold || a.name.localeCompare(b.name))
    .map(({ sold: _sold, ...k }) => k);
});

export const wordsOf = (q: string) => q.toLowerCase().split(/\s+/).map((w) => w.slice(0, 30)).filter(Boolean).slice(0, 6);
export async function marketMeals(words: string[], each: number, limit: number): Promise<MarketMeal[]> {
  const rows = await db.$queryRaw<(MarketMeal & { sold: bigint })[]>`SELECT * FROM market_meals(${words}::text[], ${each}::int, ${limit}::int)`;
  return rows.map(({ sold: _sold, ...m }) => m);
}

/** Areas that any kitchen delivers to, once each. */
export const areasOf = (ks: MarketKitchen[]) => [...new Map(ks.filter((k) => k.delivers).flatMap((k) => k.zones).map((z) => [z.name.trim().toLowerCase(), z.name.trim()])).values()].sort((a, b) => a.localeCompare(b));
export const zoneIn = (k: MarketKitchen, area: string) => (k.delivers ? k.zones.find((z) => z.name.trim().toLowerCase() === area.trim().toLowerCase()) : undefined);

/** A kitchen by its name in the address. Orders already placed stay reachable after a kitchen leaves the site. */
export const anyKitchen = cache(async (slug: string): Promise<Tenant> => (await db.tenant.findUnique({ where: { slug } })) ?? notFound());
export const onMarket = (t: Tenant) => t.state === 'ACTIVE' && t.listed;
export async function marketKitchen(slug: string) {
  const t = await anyKitchen(slug);
  return onMarket(t) ? t : notFound();
}
