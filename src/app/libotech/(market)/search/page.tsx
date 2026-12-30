import Link from 'next/link';
import { areasOf, marketKitchens, marketMeals, wordsOf, zoneIn } from '@/lib/market';
import { FindFood, KitchenCard, MealCard } from '../../market-cards';

export const metadata = { title: 'Find food' };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 80) ?? '';

export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams, q = one(p.q), area = one(p.area), kind = one(p.kind), words = wordsOf(q);
  const all = await marketKitchens();
  const near = all.filter((k) => (!area || zoneIn(k, area)) && (!kind || k.kind === kind)), here = new Set(near.map((k) => k.slug));
  const meals = words.length ? (await marketMeals(words, 40, 200)).filter((m) => here.has(m.slug)).slice(0, 48) : [];
  // A kitchen shows when its own name or kind fits, or when it makes something that does.
  const kitchens = words.length ? near.filter((k) => words.every((w) => `${k.name} ${k.kind}`.toLowerCase().includes(w)) || meals.some((m) => m.slug === k.slug)) : near;
  const title = q ? `“${q}”` : kind || (area ? `Delivered to ${area}` : 'Every kitchen');
  return (
    <div className="mx-auto max-w-[1320px] px-5 pt-32 sm:px-8 lg:pt-36">
      <h1 className="shout pb-6 text-[clamp(34px,4.6vw,64px)] break-words">{title}</h1>
      <FindFood q={q} area={area} areas={areasOf(all)} />
      {!kitchens.length && !meals.length ? (
        <div className="flex flex-col items-start gap-5 py-14"><p className="text-lg">{area ? `No kitchen that delivers to ${area} has this. Try any area, or a shorter word.` : 'No kitchen has this right now. Try a shorter word, like “burger”.'}</p><Link href="/search" className="btn btn-main">See every kitchen</Link></div>
      ) : (
        <>
          {meals.length > 0 && <section aria-labelledby="m-h" className="pt-12"><h2 id="m-h" className="title pb-6 text-3xl">Meals</h2><ul className="grid gap-x-6 gap-y-6 sm:grid-cols-2 sm:gap-y-10 lg:grid-cols-4">{meals.map((m) => <li key={m.id}><MealCard m={m} /></li>)}</ul></section>}
          <section aria-labelledby="k-h" className="pt-12"><h2 id="k-h" className="title pb-6 text-3xl">{q ? 'Kitchens that make it' : `${kitchens.length} ${kitchens.length === 1 ? 'kitchen' : 'kitchens'}`}</h2><ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{kitchens.map((k) => <li key={k.slug}><KitchenCard k={k} area={area} /></li>)}</ul></section>
        </>
      )}
    </div>
  );
}
