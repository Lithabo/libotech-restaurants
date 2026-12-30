import Link from 'next/link';
import { rand } from '@/lib/format';
import { everyPlan, plans, whatsappPlan } from '@/lib/plans';

const photos = {
  one: ['/kitchens/plan-quick-bite.webp', 'A burger and chips in a takeaway box'],
  few: ['/kitchens/plan-full-plate.webp', 'Grilled chicken with pap and salads'],
  many: ['/kitchens/plan-family-feast.webp', 'A platter of boerewors, chicken, wraps and salad'],
} as const;
const totals = { one: 'For your one kitchen', few: 'One price for all your kitchens, up to 5', many: 'One price for all your kitchens, up to 10. For more than 10, talk to us' };
const Tick = () => <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0"><path d="m5 11.500 4 4 8-9" /></svg>;

/** Three cards of the same size, smallest plan first. Each has one price for the whole plan. */
export function Plans() {
  const testSite = process.env.TEST_SITE === '1';
  return (
    <>
      {testSite && <p className="mx-3 mb-6 rounded-2xl bg-accent px-5 py-3 text-lg font-semibold text-onaccent sm:mx-0">Test page: these prices are suggestions. They are not on the live website.</p>}
      <div className="grid gap-5 lg:grid-cols-3">{plans.map((p) => {
        const last = p.id === 'many';
        const points = [...(p === whatsappPlan ? ['Customers order in a WhatsApp chat that replies by itself'] : []), ...p.points];
        return (
          <article key={p.id} className={`flex flex-col overflow-hidden rounded-[28px] ${last ? 'bg-hero text-onhero' : 'bg-surface'}`}>
            <img src={photos[p.id][0]} alt={photos[p.id][1]} width={960} height={640} loading="lazy" className="aspect-[2/1] w-full object-cover lg:aspect-[16/10]" />
            <div className="flex flex-1 flex-col p-6 sm:p-7 xl:p-8">
              <h3 className="title text-[32px] xl:text-4xl">{p.name}</h3>
              <p className="pt-2 text-lg font-bold">{p.size}</p>
              <p className={`pt-1 leading-relaxed lg:min-h-[4.9em] ${last ? '' : 'text-muted'}`}>{p.for}{p === whatsappPlan && '. Also for a smaller kitchen that wants WhatsApp ordering'}</p>
              <div className={`mt-5 border-t pt-6 lg:min-h-36 ${last ? 'border-white/25' : 'border-line'}`}>
                {p.monthly === null ? <p className="title text-3xl">Ask us for a price</p> : <>
                  <p className="flex flex-wrap items-baseline gap-x-2 text-lg"><strong className="title tab-nums text-5xl">{rand(p.monthly * 100)}</strong><span>a month</span></p>
                  <p className="pt-3 leading-relaxed">{totals[p.id]}</p>
                </>}
              </div>
              <ul className="flex flex-1 flex-col gap-3 pt-4 pb-8">{points.map((x) => <li key={x} className="flex gap-3"><Tick />{x}</li>)}</ul>
              <Link href={`/start?plan=${p.id}`} className={`btn min-h-14 text-lg ${last ? 'bg-accent text-onaccent hover:brightness-105' : 'btn-main'}`}>Choose {p.name}</Link>
            </div>
          </article>
        );
      })}</div>
      <div className="flex flex-col gap-4 px-3 pt-10 sm:px-0 lg:flex-row lg:items-baseline lg:gap-10"><h3 className="title shrink-0 text-2xl">In every plan</h3><ul className="flex flex-wrap gap-x-7 gap-y-3 text-lg">{everyPlan.map((x) => <li key={x} className="flex gap-2"><Tick />{x}</li>)}</ul></div>
    </>
  );
}
