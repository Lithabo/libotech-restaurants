import Link from 'next/link';
import { rand } from '@/lib/format';
import { everyPlan, MONTHLY_INVOICES, plans, whatsappPlan } from '@/lib/plans';

const photos = {
  one: ['/kitchens/plan-quick-bite.webp', 'A burger and chips in a takeaway box'],
  few: ['/kitchens/plan-full-plate.webp', 'Grilled chicken with pap and salads'],
  many: ['/kitchens/plan-family-feast.webp', 'A platter of boerewors, chicken, wraps and salad'],
} as const;
const totals = { one: 'For your one kitchen', few: 'One price for all your kitchens, up to 5', many: 'One price for all your kitchens, up to 10. For more than 10, talk to us' };
const Tick = () => <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0"><path d="m5 11.500 4 4 8-9" /></svg>;

/** Three cards of the same size, smallest plan first. Each has one price for the whole plan. */
export function Plans() {
  return (
    <>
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
      {MONTHLY_INVOICES && <Invoices />}
    </>
  );
}

const lines = ['Your plan and the month it is for', 'The amount, and the date to pay by', 'The bank details to pay into'];
function Invoices() {
  const p = plans[0]!;
  const total = p.monthly === null ? '' : rand(p.monthly * 100);
  return (
    <section aria-labelledby="invoices" className="mt-12 grid items-center gap-9 overflow-hidden rounded-[28px] bg-[#fbe38c] p-6 text-ink sm:p-9 lg:mt-16 lg:grid-cols-2 lg:gap-14 lg:p-12">
      <div className="flex flex-col gap-4"><h3 id="invoices" className="title text-[clamp(30px,3.2vw,44px)]">An invoice every month</h3>
        <p className="max-w-[44ch] text-lg leading-relaxed">After your free days, LiboTech sends you an invoice each month for your plan. Keep it for your books, your bookkeeper or your tax.</p>
        <ul className="flex flex-col gap-3 pt-1 text-lg">{lines.map((x) => <li key={x} className="flex gap-3"><Tick />{x}</li>)}</ul></div>
      <div aria-hidden className="mx-auto w-full max-w-[430px] rounded-2xl bg-surface p-6 shadow-[0_24px_48px_-24px_rgb(12_53_41/0.5)] sm:p-7">
        <div className="flex items-start justify-between gap-4"><div><p className="title text-2xl">LiboTech</p><p className="pt-1 text-muted">Invoice for Takeaway Pro</p></div><p className="rounded-full bg-soft px-3 py-1 font-semibold">Sample</p></div>
        <dl className="mt-6 flex flex-col gap-3 border-t border-line pt-5"><div className="flex justify-between gap-4"><dt className="text-muted">For</dt><dd className="font-semibold">Your kitchen</dd></div><div className="flex justify-between gap-4"><dt className="text-muted">{p.name} plan, 1 month</dt><dd className="tab-nums font-semibold">{total}</dd></div></dl>
        <p className="mt-5 flex items-baseline justify-between gap-4 border-t border-line pt-5"><span className="text-lg font-bold">To pay</span><strong className="title tab-nums text-4xl">{total}</strong></p>
      </div>
    </section>
  );
}
