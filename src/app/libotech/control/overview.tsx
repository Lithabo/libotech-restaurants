import Link from 'next/link';
import { Power } from './parts';
import { count, todo, whatsapp, whole, type KitchenLine } from './lines';

export function Overview({ kitchens }: { kitchens: KitchenLine[] }) {
  const on = kitchens.filter((k) => k.state === 'ACTIVE'), jobs = todo(kitchens);
  const best = [...on].filter((k) => k.cents).sort((a, b) => b.cents - a.cents).slice(0, 6), top = best[0]?.cents ?? 1;
  const facts: [number, string][] = [[on.length, on.length === 1 ? 'kitchen on' : 'kitchens on'], [on.reduce((t, k) => t + k.orders, 0), 'orders'], [on.filter((k) => k.trial !== null && k.trial > 0).length, 'on a free trial'], [kitchens.filter((k) => k.state === 'PENDING').length, 'waiting for you']];
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div><h1 className="text-lg font-semibold">Sold through your kitchens, last 30 days</h1><p className="title tab-nums text-6xl tracking-[-0.045em] sm:text-8xl">{whole(on.reduce((t, k) => t + k.cents, 0))}</p></div>
        <Link href="/control/new" className="btn btn-main min-h-14 px-7 text-lg">Add a kitchen</Link>
      </div>
      <dl className="grid grid-cols-2 gap-x-14 gap-y-4 text-lg sm:flex sm:flex-wrap">{facts.map(([n, name]) => <div key={name} className="flex flex-row-reverse items-baseline justify-end gap-2"><dt>{name}</dt><dd className="tab-nums text-3xl font-extrabold">{n}</dd></div>)}</dl>
      <section><h2 className="pb-3 text-2xl font-extrabold">Needs you</h2>
        {jobs.length ? <ul className="card card-list">{jobs.map(({ k, why }) => (
          <li key={k.id + why} className={`grid items-center gap-x-6 gap-y-4 border-b border-line p-5 md:grid-cols-[minmax(0,1fr)_auto] ${k.state === 'PENDING' ? 'bg-[#fdf0bf]' : ''}`}>
            <div className="min-w-0"><h3 className="text-xl font-extrabold"><Link href={`/control/kitchens/${k.id}`} className="underline-offset-4 hover:underline">{k.name}</Link></h3><p>{why}</p></div>
            <div className="flex flex-wrap items-start gap-2">{k.phone && <><a href={`tel:${k.phone.replace(/\s/g, '')}`} className="btn btn-line" aria-label={`Call ${k.name}`}>Call</a><a href={whatsapp(k.phone)} target="_blank" rel="noreferrer" className="btn btn-line" aria-label={`WhatsApp ${k.name}`}>WhatsApp</a></>}{k.state === 'PENDING' ? <Power k={k} /> : <Link href={`/control/kitchens/${k.id}`} className="btn btn-main" aria-label={`Open ${k.name}`}>Open</Link>}</div>
          </li>
        ))}</ul> : <p className="card p-6 text-lg">Nothing is waiting. New kitchens that apply show here.</p>}
      </section>
      <section className="card p-6"><h2 className="pb-3 text-2xl font-extrabold">Top kitchens, last 30 days</h2>
        {best.length ? <ul>{best.map((k) => <li key={k.id} className="tab-nums grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1.5 border-t border-line py-3 sm:grid-cols-[220px_minmax(0,1fr)_110px]"><Link href={`/control/kitchens/${k.id}`} className="inline-flex min-h-8 items-center font-bold underline-offset-4 hover:underline">{k.name}</Link><span aria-hidden className="grow-x col-span-2 row-start-2 h-3 rounded-full bg-action sm:col-span-1 sm:row-start-auto" style={{ width: `${(k.cents / top) * 100}%` }} /><span className="text-right font-bold">{whole(k.cents)}</span></li>)}</ul> : <p>Sales show here once a kitchen takes its first order.</p>}
        <Link href="/control/kitchens" className="mt-2 inline-flex min-h-11 items-center font-bold underline underline-offset-4">See {count(kitchens.length, 'kitchen')}</Link>
      </section>
    </div>
  );
}
