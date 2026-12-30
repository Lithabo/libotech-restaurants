import Link from 'next/link';
import { areasOf, marketKitchens, marketMeals } from '@/lib/market';
import { FindFood, KitchenCard, MealCard } from '../market-cards';

const wide = 'mx-auto max-w-[1320px] px-5 sm:px-8';
const grounds = ['bg-[#fbe38c]', 'bg-[#f8c6cf]', 'bg-[#c6e6d1]', 'bg-[#d9dcf5]'];

export default async function Front() {
  const [kitchens, meals] = await Promise.all([marketKitchens(), marketMeals([], 3, 8)]);
  const kinds = [...new Set(kitchens.map((k) => k.kind).filter(Boolean))];
  return (
    <>
      <section className="relative overflow-hidden rounded-b-[36px] bg-hero text-onhero lg:rounded-b-[64px]"><div className={`${wide} grid items-center gap-8 pt-32 pb-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:pt-36 lg:pb-20`}>
        <div className="flex flex-col gap-7"><h1 className="shout text-[clamp(44px,6vw,88px)]">Hungry? Every kitchen is here</h1><p className="max-w-[40ch] text-lg leading-relaxed sm:text-xl">Pick your food, pay online or when it arrives, and the kitchen brings it to you.</p><FindFood areas={areasOf(kitchens)} big /></div>
        <img src="/kitchens/burger-cut.webp" alt="" className="mx-auto w-full max-w-[250px] sm:max-w-[320px] lg:max-w-[480px]" />
      </div></section>
      {kitchens.length === 0 ? (
        <section className={`${wide} flex flex-col items-start gap-5 py-20`}><h2 className="shout text-[clamp(32px,4vw,56px)]">The first kitchens are on their way</h2><p className="text-lg">No kitchen is taking orders here yet. Come back soon.</p></section>
      ) : (
        <>
          {kinds.length > 1 && <nav aria-label="Kinds of food" className={`${wide} grid grid-cols-2 gap-3 pt-10 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:pt-14`}>{kinds.slice(0, 4).map((k, i) => <Link key={k} href={`/search?kind=${encodeURIComponent(k)}`} className={`${grounds[i]} press title flex min-h-24 items-end rounded-[24px] p-5 text-lg text-[#0f2620] sm:text-2xl lg:min-h-32`}>{k}</Link>)}</nav>}
          <section aria-labelledby="kitchens-h" className={`${wide} pt-14 lg:pt-20`}><h2 id="kitchens-h" className="shout pb-8 text-[clamp(32px,4vw,56px)]">Kitchens</h2><ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{kitchens.slice(0, 9).map((k) => <li key={k.slug}><KitchenCard k={k} /></li>)}</ul>{kitchens.length > 9 && <Link href="/search" className="btn btn-line mt-10">See all {kitchens.length} kitchens</Link>}</section>
          {meals.length > 0 && <section aria-labelledby="meals-h" className={`${wide} pt-16 lg:pt-24`}><h2 id="meals-h" className="shout pb-8 text-[clamp(32px,4vw,56px)]">Meals to try</h2><ul className="grid gap-x-6 gap-y-6 sm:grid-cols-2 sm:gap-y-10 lg:grid-cols-4">{meals.map((m) => <li key={m.id}><MealCard m={m} /></li>)}</ul></section>}
        </>
      )}
      <section className={`${wide} pt-16 lg:pt-24`}><div className="flex flex-col items-start justify-between gap-6 rounded-[36px] bg-[#fbe38c] p-8 text-[#0f2620] sm:p-12 lg:flex-row lg:items-center"><div className="flex flex-col gap-3"><h2 className="shout text-[clamp(30px,3.6vw,50px)]">Do you cook?</h2><p className="max-w-[46ch] text-lg">Put your kitchen on Takeaway Pro. You get your own website, a till and a place here.</p></div><Link href="/sell" className="btn btn-main min-h-14 px-7 text-lg">Sell your food</Link></div></section>
    </>
  );
}
