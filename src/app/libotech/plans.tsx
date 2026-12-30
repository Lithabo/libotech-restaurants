import Link from 'next/link';
import { rand } from '@/lib/format';
import { EXAMPLE_MONTHLY, everyPlan, plans, whatsappPlan } from '@/lib/plans';

const photos = {
  one: ['/kitchens/plan-quick-bite.webp', 'A burger and chips in a takeaway box'],
  few: ['/kitchens/plan-full-plate.webp', 'Grilled chicken with pap and salads'],
  many: ['/kitchens/plan-family-feast.webp', 'A platter of boerewors, chicken, wraps and salad'],
} as const;
const one = plans[0]!;
const Tick = () => <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0"><path d="m5 11.500 4 4 8-9" /></svg>;

/** Three cards of the same size, smallest plan first. The big number is what the smallest kitchen group on that plan pays in total. */
export function Plans() {
  const testSite = process.env.TEST_SITE === '1';
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-3">{plans.map((p) => {
        const last = p.id === 'many';
        const example = p.monthly === null && testSite;
        const each = p.monthly ?? (example ? EXAMPLE_MONTHLY : null);
        const saves = p.from > 1 && p.monthly !== null && one.monthly !== null ? one.monthly - p.monthly : 0;
        const points = [...(p === whatsappPlan ? ['Customers order in a WhatsApp chat that replies by itself'] : []), ...p.points];
        return (
          <article key={p.id} className={`flex flex-col overflow-hidden rounded-[28px] ${last ? 'bg-hero text-onhero' : 'bg-surface'}`}>
            <img src={photos[p.id][0]} alt={photos[p.id][1]} width={960} height={640} loading="lazy" className="aspect-[2/1] w-full object-cover lg:aspect-[16/10]" />
            <div className="flex flex-1 flex-col p-6 sm:p-7 xl:p-8">
              <h3 className="title text-[32px] xl:text-4xl">{p.name}</h3>
              <p className="pt-2 text-lg font-bold">{p.size}</p>
              <p className={`pt-1 leading-relaxed lg:min-h-[4.9em] ${last ? '' : 'text-muted'}`}>{p.for}{p === whatsappPlan && '. Also for a smaller kitchen that wants WhatsApp ordering'}</p>
              <div className={`mt-5 border-t pt-6 lg:min-h-40 ${last ? 'border-white/25' : 'border-line'}`}>
                {each === null ? <p className="title text-3xl">Ask us for a price</p> : <>
                  <p className="flex flex-wrap items-baseline gap-x-2 text-lg">{p.from > 1 && <span>From</span>}<strong className="title tab-nums text-5xl">{rand(each * p.from * 100)}</strong><span>a month</span></p>
                  <p className="pt-3 leading-relaxed">{p.from === 1 ? 'One price for your kitchen' : `For ${p.from} kitchens, at ${rand(each * 100)} each`}{saves > 0 && <>. <strong>You save {rand(saves * 100)} on every kitchen</strong></>}</p>
                </>}
                {example && <p className="mt-3 rounded-xl bg-accent px-3 py-2 font-semibold text-onaccent">Example price, only on this test page. The real price is not set yet.</p>}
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
