import Link from 'next/link';
import { Foot, Top } from './top';
import { plans, TRIAL_DAYS } from '@/lib/plans';

type D = { no: string; shop: string; who: string; paper: string; tilt: string; meals: [string, string][]; go: string };
const dockets: D[] = [
  { no: '0412', shop: 'Bafo Kota', who: 'Naledi, delivery', paper: 'bg-[#f7b9c4]', tilt: '-rotate-2', meals: [['2 The Full House', 'Hot, extra atchar'], ['1 Russian and chips', '']], go: 'Accept order' },
  { no: '0087', shop: 'Halfpast Grill', who: 'Table 4', paper: 'bg-[#bfe3cb]', tilt: 'rotate-1', meals: [['1 Double smash', 'Beef, bacon, no pickles'], ['1 Peri-peri wings', 'Extra hot'], ['2 Ginger beer', '']], go: 'Mark ready' },
  { no: '0413', shop: 'Bafo Kota', who: 'Kabelo, collection', paper: 'bg-[#fce58a]', tilt: '-rotate-1', meals: [['1 Mutton bunny', 'Proper Durban hot']], go: 'Hand over' },
];
const Docket = ({ d, className = '' }: { d: D; className?: string }) => (
  <div className={`narrow ${d.paper} ${d.tilt} ${className} flex w-[250px] shrink-0 origin-top flex-col gap-2.5 p-5 lg:w-[36%] lg:p-4 xl:p-5 text-ink shadow-[0_26px_30px_-16px_rgb(0_0_0/0.65)]`}>
    <div><p className="title tight text-5xl">{d.no}</p><p className="pt-1 text-lg font-extrabold">{d.shop}</p><p className="font-semibold">{d.who}</p></div>
    <div className="flex flex-col gap-1.5 border-t-2 border-dashed border-ink/45 pt-2.5">{d.meals.map(([a, b]) => <div key={a}><p className="text-xl leading-tight font-extrabold">{a}</p>{b && <p className="font-medium">{b}</p>}</div>)}</div>
    <span className="mt-1 rounded-ui bg-ink py-3 text-center text-lg font-bold text-surface">{d.go}</span>
  </div>
);

const wide = 'mx-auto max-w-[1320px] px-5 sm:px-8';
const parts: { photo: string; alt: string; title: string; text: string; list: string[] }[] = [
  { photo: 'burger', alt: 'A smash burger', title: 'Sell at the counter and online', text: 'Walk-ins, tables, collections and deliveries all land on the same kitchen board, so nobody re-types an order.', list: ['A till with a PIN for each cashier', 'Cash with the change worked out, or your card machine', 'Your own ordering website with online payment', 'Cash-up at the end of every shift'] },
  { photo: 'kota', alt: 'A full kota', title: 'Know what is in the fridge', text: 'Every sale takes its bread, patties and chips off your stock. You are warned before you run out.', list: ['Low-stock warnings', 'Meals show as sold out when an ingredient is finished', 'Deliveries, counts and waste in a few taps', 'See how many of each meal you can still make'] },
  { photo: 'wings', alt: 'Flame-grilled wings', title: 'Run every kitchen and every person', text: 'Each kitchen keeps its own menu, people, stock and money. Owners see them all on one screen.', list: ['Cashiers, cooks, drivers and managers each see only their own work', 'Step between your kitchens with one sign-in', 'Copy a menu to a new kitchen', 'A record of who changed what'] },
];

export function Home() {
  return (
    <>
      <Top><nav aria-label="Main" className="flex items-center gap-1 font-bold sm:gap-5"><a href="#plans" className="hidden min-h-11 items-center px-2 underline-offset-8 hover:underline sm:inline-flex">Plans</a><a href="#signin" className="inline-flex min-h-11 items-center px-2 whitespace-nowrap underline-offset-8 hover:underline">Sign in</a><Link href="/start" className="btn bg-accent px-4 whitespace-nowrap text-onaccent sm:px-5">Start free</Link></nav></Top>
      <main>
        <section className="overflow-hidden bg-hero text-onhero"><div className={`${wide} grid grid-cols-[minmax(0,1fr)] items-center gap-x-12 gap-y-12 pt-10 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:pt-14 lg:pb-24`}>
          <div className="flex flex-col items-start gap-6">
            <h1 className="shout text-[clamp(52px,7vw,104px)]">Run your kitchen from one screen</h1>
            <p className="max-w-[34ch] text-xl leading-relaxed">Till, online orders, kitchen board, stock and staff for takeaways, restaurants and home kitchens in South Africa.</p>
            <div className="flex flex-wrap gap-3"><Link href="/start" className="btn min-h-15 bg-accent px-8 text-xl text-onaccent">Start your {TRIAL_DAYS} free days</Link><a href="#see" className="btn btn-line min-h-15 px-7 text-xl">See what it does</a></div>
          </div>
          <div aria-hidden className="relative -mr-5 sm:mr-0"><div className="h-6 rounded-full bg-gradient-to-b from-[#e6ecee] via-rail to-railedge shadow-lg" /><div className="-mt-2 flex items-start gap-4 lg:gap-0"><Docket d={dockets[0]!} className="lg:mt-0" /><Docket d={dockets[1]!} className="lg:-ml-[4%] lg:mt-3" /><Docket d={dockets[2]!} className="lg:-ml-[4%]" /></div></div>
        </div></section>

        <div id="see">{parts.map((p, i) => (
          <section key={p.title} className={['bg-[#fce58a]', 'bg-[#f7b9c4]', 'bg-[#bfe3cb]'][i]}><div className={`${wide} grid grid-cols-[minmax(0,1fr)] items-center gap-10 py-14 lg:grid-cols-2 lg:gap-20 lg:py-20`}>
            <img src={`/kitchens/${p.photo}.webp`} alt={p.alt} width={900} height={900} loading="lazy" className={`aspect-[4/3] w-full rounded-ui object-cover ${i % 2 ? 'lg:order-last' : ''}`} />
            <div className="flex flex-col gap-5"><h2 className="shout text-[clamp(40px,4.6vw,66px)]">{p.title}</h2><p className="max-w-[46ch] text-xl leading-relaxed">{p.text}</p><ul className="border-b-2 border-ink/25 text-lg font-semibold">{p.list.map((l) => <li key={l} className="border-t-2 border-ink/25 py-3">{l}</li>)}</ul></div>
          </div></section>
        ))}</div>

        <section id="plans" className="bg-page"><div className={`${wide} py-16 lg:py-24`}>
          <h2 className="shout text-[clamp(44px,5.4vw,78px)]">Pick your size</h2><p className="pt-4 pb-10 text-xl">Every plan starts with {TRIAL_DAYS} free days, from the day LiboTech switches your kitchen on.</p>
          <div className="grid border-2 border-ink lg:grid-cols-3">{plans.map((p) => (
            <article key={p.id} className="flex flex-col gap-5 border-ink p-7 not-last:border-b-2 lg:not-last:border-r-2 lg:not-last:border-b-0">
              <div><h3 className="title text-4xl">{p.name}</h3><p className="pt-2 text-lg text-muted">{p.for}</p></div>
              <p className="text-lg">{p.monthly === null ? <strong className="text-2xl">Ask us for a price</strong> : <><strong className="title text-5xl">R{p.monthly}</strong> {p.per}</>}</p>
              <ul className="flex-1 text-lg">{p.points.map((x) => <li key={x} className="border-t border-line py-2.5">{x}</li>)}</ul>
              <Link href={`/start?plan=${p.id}`} className="btn btn-main min-h-14 text-lg">Start with {p.name.toLowerCase()}</Link>
            </article>
          ))}</div>
        </div></section>

        <section id="signin" className="bg-soft"><div className={`${wide} grid gap-6 py-14 lg:grid-cols-2 lg:items-center`}><h2 className="title text-4xl">Already have a kitchen here?</h2><p className="text-xl leading-relaxed">Sign in at your own web address with <strong>/admin</strong> at the end. For example, if customers order at yourkitchen.co.za, your team signs in at yourkitchen.co.za/admin.</p></div></section>
      </main>
      <Foot />
    </>
  );
}
