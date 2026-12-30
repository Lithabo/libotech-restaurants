import Link from 'next/link';
import { FindKitchen } from './find';
import { Foot, Top } from './top';
import { Counter, Kitchens, PassScreen, Stock } from './screens';
import { plans, TRIAL_DAYS } from '@/lib/plans';

const wide = 'mx-auto max-w-[1320px] px-5 sm:px-8';
const parts: { title: string; text: string; list: string[] }[] = [
  { title: 'Sell at the counter and online', text: 'Walk-ins, tables, collections and deliveries all land on the same kitchen board, so nobody re-types an order.', list: ['A till with a PIN for each cashier', 'Cash with the change worked out, or your card machine', 'Your own ordering website with online payment', 'Cash-up at the end of every shift'] },
  { title: 'Know what is in the fridge', text: 'Every sale takes its bread, patties and chips off your stock. You are warned before you run out.', list: ['Low-stock warnings', 'Meals show as sold out when an ingredient is finished', 'Deliveries, counts and waste in a few taps', 'See how many of each meal you can still make'] },
  { title: 'Run every kitchen and every person', text: 'Each kitchen keeps its own menu, people, stock and money. Owners see them all on one screen.', list: ['Cashiers, cooks, drivers and managers each see only their own work', 'Step between your kitchens with one sign-in', 'Copy a menu to a new kitchen', 'A record of who changed what'] },
];

const Tick = () => <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0"><path d="m5 11.500 4 4 8-9" /></svg>;
const views = [Counter, Stock, Kitchens];
const grounds = ['bg-[#fbe38c]', 'bg-[#f8c6cf]', 'bg-[#c6e6d1]'];

export function Home() {
  return (
    <>
      <Top><nav aria-label="Main" className="flex items-center gap-1 font-semibold sm:gap-5"><a href="#plans" className="hidden min-h-11 items-center px-2 underline-offset-8 hover:underline sm:inline-flex">Plans</a><a href="#signin" className="inline-flex min-h-11 items-center px-2 whitespace-nowrap underline-offset-8 hover:underline">Sign in</a><Link href="/start" className="btn btn-main px-5 whitespace-nowrap sm:px-6">Start free</Link></nav></Top>
      <main>
        <section className="overflow-hidden rounded-b-[36px] bg-hero text-onhero lg:rounded-b-[64px]"><div className={`${wide} pt-32 lg:pt-44`}>
          <div className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <h1 className="shout text-[clamp(42px,6.3vw,92px)]">Run your kitchen from one screen</h1>
            <div className="flex flex-col items-start gap-7 lg:pb-3">
              <p className="max-w-[38ch] text-lg leading-relaxed sm:text-xl">Till, online orders, kitchen board, stock and staff for takeaways, restaurants and home kitchens in South Africa.</p>
              <div className="flex flex-wrap gap-3"><Link href="/start" className="btn min-h-14 bg-accent px-7 text-lg text-onaccent hover:brightness-105">Start your {TRIAL_DAYS} free days</Link><a href="#see" className="btn btn-line min-h-14 px-6 text-lg">See what it does</a></div>
            </div>
          </div>
          <PassScreen />
        </div></section>

        <div id="see" className={`${wide} scroll-mt-24 flex flex-col gap-20 py-20 lg:gap-32 lg:py-32`}>{parts.map((p, i) => {
          const View = views[i]!;
          return (
            <section key={p.title} className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-12 lg:gap-0">
              <div data-reveal className={`${grounds[i]} relative rounded-[36px] lg:col-span-7 lg:rounded-[48px] ${i % 2 ? 'lg:order-last' : ''}`}><View /></div>
              <div className={`flex flex-col gap-5 lg:col-span-5 ${i % 2 ? 'lg:pr-16' : 'lg:pl-16'}`}><h2 className="shout text-[clamp(32px,3.5vw,50px)]">{p.title}</h2><p className="max-w-[46ch] text-lg leading-relaxed text-muted">{p.text}</p><ul className="flex flex-col gap-3 pt-1 text-lg">{p.list.map((l) => <li key={l} className="flex gap-3"><Tick />{l}</li>)}</ul></div>
            </section>
          );
        })}</div>

        <section id="plans" className="mx-3 scroll-mt-24 rounded-[36px] bg-soft sm:mx-6 lg:rounded-[64px]"><div className="mx-auto max-w-[1320px] px-3 py-16 sm:px-8 lg:py-24">
          <div className="flex flex-col gap-4 px-3 pb-11 sm:px-0"><h2 className="shout text-[clamp(38px,5vw,72px)]">Pick your size</h2><p className="max-w-[52ch] text-lg leading-relaxed text-muted sm:text-xl">Every plan starts with {TRIAL_DAYS} free days, from the day the Takeaway Pro team switches your kitchen on.</p></div>
          <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">{plans.map((p, i) => (
            <article key={p.id} className={`flex flex-col gap-7 rounded-[28px] p-7 xl:p-9 ${i ? 'bg-surface' : 'bg-hero text-onhero'}`}>
              <div className="lg:min-h-32"><h3 className="title text-3xl">{p.name}</h3><p className="pt-1 text-lg font-bold">{p.size}</p><p className={`pt-2 leading-relaxed ${i ? 'text-muted' : ''}`}>{p.for}</p></div>
              <p className="flex min-h-14 flex-wrap items-baseline gap-x-2">{p.monthly === null ? <strong className="title text-2xl">Ask us for a price</strong> : <><strong className="title tab-nums text-5xl">R{p.monthly}</strong> {p.per}</>}</p>
              <ul className="flex flex-1 flex-col gap-3">{p.points.map((x) => <li key={x} className="flex gap-3"><Tick />{x}</li>)}</ul>
              <Link href={`/start?plan=${p.id}`} className={`btn min-h-14 text-lg ${i ? 'btn-line' : 'bg-accent text-onaccent hover:brightness-105'}`}>Choose {p.name}</Link>
            </article>
          ))}</div>
        </div></section>

        <section id="signin" className="scroll-mt-24"><div className={`${wide} grid gap-5 py-16 lg:grid-cols-2 lg:gap-8 lg:py-24`}>
          <div className="flex flex-col items-start gap-5 rounded-[28px] bg-hero p-7 text-onhero xl:p-9"><h2 className="title text-3xl">I&apos;m new here</h2><p className="text-lg leading-relaxed">Open your kitchen in about 2 minutes. You get your own web address and can add your menu straight away. Your {TRIAL_DAYS} free days start when the Takeaway Pro team switches your kitchen on.</p><Link href="/start" className="btn mt-auto min-h-14 bg-accent px-7 text-lg text-onaccent hover:brightness-105">Start free</Link></div>
          <div className="flex flex-col gap-5 rounded-[28px] bg-soft p-7 xl:p-9"><h2 className="title text-3xl">I have a kitchen</h2><FindKitchen /></div>
        </div></section>
      </main>
      <Foot />
    </>
  );
}
