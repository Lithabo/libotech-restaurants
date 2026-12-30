import Link from 'next/link';
import { FindKitchen } from './find';
import { Foot, Top } from './top';
import { Counter, Kitchens, PassScreen, Stock } from './screens';
import { rand } from '@/lib/format';
import { GRACE_DAYS } from '@/lib/billing';
import { plans, TRIAL_DAYS, whatsappPlan } from '@/lib/plans';

const wide = 'mx-auto max-w-[1320px] px-5 sm:px-8';
const parts: { title: string; text: string; list: string[] }[] = [
  { title: 'Sell at the counter and online', text: 'Walk-ins, tables, collections and deliveries all land on the same kitchen board, so nobody re-types an order.', list: ['A till with a PIN for each cashier', 'Cash with the change worked out, or your card machine', 'Your own ordering website with online payment', 'Cash-up at the end of every shift'] },
  { title: 'Know what is in the fridge', text: 'Every sale takes its bread, patties and chips off your stock. You are warned before you run out.', list: ['Low-stock warnings', 'Meals show as sold out when an ingredient is finished', 'Deliveries, counts and waste in a few taps', 'See how many of each meal you can still make'] },
  { title: 'Run every kitchen and every person', text: 'Each kitchen keeps its own menu, people, stock and money. Owners see them all on one screen.', list: ['Cashiers, cooks, drivers and managers each see only their own work', 'Step between your kitchens with one sign-in', 'Copy a menu to a new kitchen', 'A record of who changed what'] },
];

const one = plans[0]!, few = plans[1]!;
const questions: [string, string][] = [
  ['What does it cost?', `One kitchen is R${one.monthly} ${one.per}. With 2 to 5 kitchens it is R${few.monthly} ${few.per}, so 2 kitchens cost ${rand(few.monthly! * 200)} a month. For 6 or more, ask us for a price.`],
  ['Do I need a bank card to start?', `No. You fill in the form and use your ${TRIAL_DAYS} free days. They start when the Takeaway Pro team switches your kitchen on, not when you sign up.`],
  ['How do I pay?', 'By bank transfer, on an invoice we send you. If you want to buy straight away, tap "I want to buy now" after you sign up and we will send the invoice.'],
  ['What happens if I pay late?', `We remind you before your payment is due and on the day. Your website then stays on for ${GRACE_DAYS} more days. After that it pauses, and customers see that you are taking a short break. Nothing is deleted, and it comes back when you pay.`],
  ['Do I need special equipment?', 'No. It works in the web browser on a phone, tablet or computer. You can keep using the card machine you have.'],
  ['Can customers pay me online?', 'Yes, once you connect your own Paystack account. Until then you can sell at the counter and show your menu online.'],
  ['What do I need for WhatsApp ordering?', `Your ordering website works without it. A WhatsApp chat that takes orders and replies by itself comes with the ${whatsappPlan.name} plan. You can take that plan with any number of kitchens, even one.${whatsappPlan.monthly === null ? ' Ask us for the price.' : ''} You also need three things of your own: a phone number that isn't already on WhatsApp, such as a new SIM card, your own Meta business account, and a way to pay Meta, because it may charge for messages. Meta's charges are separate from your plan.`],
  ['Can I change my menu myself?', 'Yes. You change your meals, prices, photos and opening hours whenever you want.'],
];

const Tick = () => <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0"><path d="m5 11.500 4 4 8-9" /></svg>;
const views = [Counter, Stock, Kitchens];
const grounds = ['bg-[#fbe38c]', 'bg-[#f8c6cf]', 'bg-[#c6e6d1]'];

export function Home() {
  return (
    <>
      <Top><nav aria-label="Main" className="flex items-center gap-1 font-semibold sm:gap-5"><a href="#plans" className="hidden min-h-11 items-center px-2 underline-offset-8 hover:underline sm:inline-flex">Prices</a><a href="#questions" className="hidden min-h-11 items-center px-2 underline-offset-8 hover:underline md:inline-flex">Questions</a><a href="#signin" className="inline-flex min-h-11 items-center px-2 whitespace-nowrap underline-offset-8 hover:underline">Sign in</a><Link href="/start" className="btn btn-main px-5 whitespace-nowrap sm:px-6">Start free</Link></nav></Top>
      <main>
        <section className="overflow-hidden rounded-b-[36px] bg-hero text-onhero lg:rounded-b-[64px]"><div className={`${wide} pt-32 lg:pt-44`}>
          <div className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <h1 className="shout text-[clamp(42px,6.3vw,92px)]">Run your kitchen from one screen</h1>
            <div className="flex flex-col items-start gap-7 lg:pb-3">
              <p className="max-w-[38ch] text-lg leading-relaxed sm:text-xl">Till, online orders, kitchen board, stock and staff for takeaways, restaurants and home kitchens in South Africa.</p>
              <div className="flex flex-wrap gap-3"><Link href="/start" className="btn min-h-14 bg-accent px-7 text-lg text-onaccent hover:brightness-105">Start your {TRIAL_DAYS} free days</Link><a href="#see" className="btn btn-line min-h-14 px-6 text-lg">See what it does</a></div>
              <p className="text-lg">From R{one.monthly} {one.per} after your free days. <a href="#plans" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">See all prices</a></p>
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

        <section id="zipnaz" className={`${wide} grid scroll-mt-24 items-center gap-10 pb-20 lg:grid-cols-12 lg:gap-16 lg:pb-32`}>
          <img src="/kitchens/zip-naz.webp" alt="The Zip-Naz Foods website, with flame-grilled chicken, pap and salads" width={1600} height={1000} loading="lazy" className="h-auto w-full rounded-[28px] lg:col-span-7" />
          <div className="flex flex-col items-start gap-5 lg:col-span-5"><h2 className="shout text-[clamp(32px,3.5vw,50px)]">Our first client: <span className="whitespace-nowrap">Zip-Naz</span> Foods</h2><p className="max-w-[46ch] text-lg leading-relaxed text-muted">Zip-Naz is a takeaway in Umgababa, KwaZulu-Natal. Its Takeaway Pro website shows the food in photos, puts the Tuesday special on top, and takes orders on WhatsApp in one tap. The owner changes the menu, prices and opening hours. Ordering on the website opens soon.</p><div className="flex flex-wrap gap-3"><a href="https://zipnaz.libotech.ai" target="_blank" rel="noopener noreferrer" className="btn btn-line min-h-14 px-7 text-lg">Visit Zip-Naz<span className="sr-only"> (opens in a new tab)</span></a><Link href="/start" className="btn btn-main min-h-14 px-7 text-lg">Build yours</Link></div></div>
        </section>

        <section id="plans" className="mx-3 scroll-mt-24 rounded-[36px] bg-soft sm:mx-6 lg:rounded-[64px]"><div className="mx-auto max-w-[1320px] px-3 py-16 sm:px-8 lg:py-24">
          <div className="flex flex-col gap-4 px-3 pb-11 sm:px-0"><h2 className="shout text-[clamp(38px,5vw,72px)]">Pick your size</h2><p className="max-w-[52ch] text-lg leading-relaxed text-muted sm:text-xl">Every plan starts with {TRIAL_DAYS} free days, from the day the Takeaway Pro team switches your kitchen on. After that you pay each month by bank transfer.</p></div>
          <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">{plans.map((p, i) => (
            <article key={p.id} className={`flex flex-col gap-7 rounded-[28px] p-7 xl:p-9 ${i ? 'bg-surface' : 'bg-hero text-onhero'}`}>
              <div className="lg:min-h-32"><h3 className="title text-3xl">{p.name}</h3><p className="pt-1 text-lg font-bold">{p.size}</p><p className={`pt-2 leading-relaxed ${i ? 'text-muted' : ''}`}>{p.for}{p === whatsappPlan && '. Also for a smaller kitchen that wants WhatsApp ordering'}</p></div>
              <p className="flex min-h-14 flex-wrap items-baseline gap-x-2">{p.monthly === null ? <strong className="title text-2xl">Ask us for a price</strong> : <><strong className="title tab-nums text-5xl">R{p.monthly}</strong> {p.per}</>}</p>
              <ul className="flex flex-1 flex-col gap-3">{[...p.points, ...(p === whatsappPlan ? ['Customers order in a WhatsApp chat that replies by itself'] : [])].map((x) => <li key={x} className="flex gap-3"><Tick />{x}</li>)}</ul>
              <Link href={`/start?plan=${p.id}`} className={`btn min-h-14 text-lg ${i ? 'btn-line' : 'bg-accent text-onaccent hover:brightness-105'}`}>Choose {p.name}</Link>
            </article>
          ))}</div>
        </div></section>

        <section id="questions" className={`${wide} grid scroll-mt-24 gap-8 pt-20 lg:grid-cols-12 lg:gap-16 lg:pt-32`}>
          <h2 className="shout text-[clamp(32px,3.5vw,50px)] lg:col-span-4">Questions people ask</h2>
          <div className="border-b border-line lg:col-span-8">{questions.map(([q, a]) => <details key={q} className="group border-t border-line"><summary className="flex min-h-16 list-none items-center justify-between gap-6 py-4 text-xl font-bold [&::-webkit-details-marker]:hidden">{q}<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden className="shrink-0 transition-transform group-open:rotate-45"><path d="M11 4v14M4 11h14" /></svg></summary><p className="max-w-[62ch] pb-6 text-lg leading-relaxed text-muted">{a}</p></details>)}</div>
        </section>

        <section id="signin" className="scroll-mt-24"><div className={`${wide} grid gap-5 py-16 lg:grid-cols-2 lg:gap-8 lg:py-24`}>
          <div className="flex flex-col items-start gap-5 rounded-[28px] bg-hero p-7 text-onhero xl:p-9"><h2 className="title text-3xl">I&apos;m new here</h2><p className="text-lg leading-relaxed">Open your kitchen in about 2 minutes. You get your own web address and can add your menu straight away. Your {TRIAL_DAYS} free days start when the Takeaway Pro team switches your kitchen on.</p><Link href="/start" className="btn mt-auto min-h-14 bg-accent px-7 text-lg text-onaccent hover:brightness-105">Start free</Link></div>
          <div className="flex flex-col gap-5 rounded-[28px] bg-soft p-7 xl:p-9"><h2 className="title text-3xl">I have a kitchen</h2><FindKitchen /></div>
        </div></section>
      </main>
      <Foot floatChat />
    </>
  );
}
