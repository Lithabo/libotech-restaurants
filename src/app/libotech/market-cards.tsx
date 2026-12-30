import Link from 'next/link';
import { rand } from '@/lib/format';
import { zoneIn, type MarketKitchen, type MarketMeal } from '@/lib/market';

const photo = (id: string) => ({ src: `/media/${id}`, srcSet: `/media/${id}?w=480 480w, /media/${id}?w=960 960w` });

export function KitchenCard({ k, area }: { k: MarketKitchen; area?: string }) {
  const zone = area ? zoneIn(k, area) : undefined, cheap = zone ?? (k.delivers ? k.zones[0] : undefined);
  return (
    <Link href={`/k/${k.slug}`} className="zoom group flex h-full flex-col gap-4">
      <span className="relative block overflow-hidden rounded-[28px] bg-photo">
        {k.photo ? <img {...photo(k.photo)} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 420px" alt="" loading="lazy" className={`dish aspect-16/10 w-full object-cover ${k.open ? '' : 'opacity-70 grayscale'}`} /> : <span className="block aspect-16/10" />}
        <span className={`absolute top-4 left-4 rounded-full px-3.5 py-1.5 text-[15px] font-bold ${k.open ? 'bg-[#c6e6d1] text-[#0f2620]' : 'bg-white text-[#0f2620]'}`}>{k.status}</span>
      </span>
      <span className="flex flex-col gap-1 px-1">
        <strong className="title text-2xl underline-offset-4 group-hover:underline">{k.name}</strong>
        <span className="text-muted">{[k.kind, k.address].filter(Boolean).join(', ')}</span>
        <span className="tab-nums font-semibold">{cheap ? `Delivery ${zone ? '' : 'from '}${cheap.feeCents ? rand(cheap.feeCents) : 'free'}, about ${k.prep + cheap.minutes} min` : `Collect in about ${k.prep} min`}</span>
        {k.pay && <span className="text-muted">{k.pay}</span>}
      </span>
    </Link>
  );
}

export function MealCard({ m }: { m: MarketMeal }) {
  return (
    <Link href={`/k/${m.slug}?meal=${m.id}`} className="zoom group flex h-full gap-4 sm:flex-col">
      <span className="block w-28 shrink-0 self-start overflow-hidden rounded-[22px] bg-photo sm:w-full sm:rounded-[28px]">{m.imageId ? <img {...photo(m.imageId)} sizes="(max-width: 640px) 112px, 320px" alt="" loading="lazy" className="dish aspect-square w-full object-cover sm:aspect-5/4" /> : <span className="block aspect-square sm:aspect-5/4" />}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <strong className="text-[19px] leading-snug tracking-[-0.015em] underline-offset-4 group-hover:underline">{m.name}</strong>
        <span className="text-muted">{m.kitchen}</span>
        <span className="title tab-nums pt-2 text-xl">{rand(m.priceCents)}</span>
      </span>
    </Link>
  );
}

export function FindFood({ q = '', area = '', areas, big }: { q?: string; area?: string; areas: string[]; big?: boolean }) {
  return (
    <form action="/search" role="search" className={`flex flex-col gap-2 rounded-[28px] bg-surface p-3 text-ink sm:flex-row sm:rounded-full sm:p-2 ${big ? 'shadow-[0_24px_50px_-24px_rgb(0_0_0/0.6)]' : 'border border-line'}`}>
      <label className="flex min-h-13 flex-[1.3] items-center gap-3 rounded-full px-4 focus-within:outline-3 focus-within:outline-ink"><svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden className="shrink-0"><circle cx="9.500" cy="9.500" r="6.500" /><path d="m14.500 14.500 5 5" /></svg><span className="sr-only">Meal or kitchen</span><input name="q" defaultValue={q} maxLength={80} placeholder="Burger, kota, wings" enterKeyHint="search" className="w-full min-w-0 bg-transparent text-lg outline-none placeholder:text-muted" /></label>
      {areas.length > 0 && <label className="flex min-h-13 flex-1 items-center rounded-full px-4 max-sm:border-t max-sm:border-line max-sm:rounded-none sm:border-l sm:border-line sm:rounded-none"><span className="sr-only">Deliver to</span><select name="area" defaultValue={area} className="w-full min-w-0 bg-transparent text-lg outline-offset-4"><option value="">Any area</option>{areas.map((a) => <option key={a}>{a}</option>)}</select></label>}
      <button className="btn min-h-13 bg-accent px-7 text-lg whitespace-nowrap text-onaccent hover:brightness-105">Find food</button>
    </form>
  );
}
