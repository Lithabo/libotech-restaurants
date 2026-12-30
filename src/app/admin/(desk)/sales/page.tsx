import { Count } from '@/components/motion';
import Link from 'next/link';
import { Bars } from './bars';
import { ThisPhone } from './this-phone';
import { ActionForm } from '@/components/admin';
import { saveSummary, sendSummaryNow } from '../../summary-actions';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { dayAndTime, rand } from '@/lib/format';
import { sales, type Range } from '@/lib/sales';
import { local } from '@/lib/hours';
import { phoneKey } from '@/lib/push';
import { dayInShort, sayDay, times } from '@/lib/summary';
import { photos } from '@/lib/today';

export const metadata = { title: 'Sales' };
const ranges: [Range, string, string, string][] = [['day', 'Today', 'today', 'this time yesterday'], ['week', '7 days', 'last 7 days', 'the 7 days before'], ['month', '30 days', 'last 30 days', 'the 30 days before']];
const whole = (c: number) => rand(Math.round(c / 100) * 100);

export default async function Sales({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  const wanted = (await searchParams).range;
  const [range, , name, against] = ranges.find(([k]) => k === wanted) ?? ranges[1]!;
  const d = await withTenant(tenant.id, (tx) => sales(tx, range));
  const pics = await withTenant(tenant.id, photos);
  const shifts = await withTenant(tenant.id, (tx) => tx.shift.findMany({ where: { closedAt: { not: null } }, orderBy: { closedAt: 'desc' }, take: 10, include: { staff: { select: { name: true } } } }));
  const now = new Date();
  const daily = await withTenant(tenant.id, async (tx) => ({ said: sayDay(await dayInShort(tx, local(now).date, now), tenant.name), phones: (await tx.pushSub.findMany({ where: { staffId: staff.id }, select: { endpoint: true } })).map((p) => p.endpoint) }));
  const change = d.prevCents ? Math.round(((d.totalCents - d.prevCents) / d.prevCents) * 100) : null;
  const best = d.meals[0]?.n ?? 1;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div><h1 className="text-lg font-semibold">Revenue, {name}</h1><p className="title tab-nums text-7xl tracking-[-0.045em] sm:text-8xl"><Count value={d.totalCents} money /></p>
          <p className="pt-2 text-lg">{change === null ? 'No earlier sales to compare with yet' : change === 0 ? `The same as ${against}` : `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than ${against}`}</p></div>
        <nav aria-label="Period" className="seg">{ranges.map(([k, label]) => <Link key={k} href={`?range=${k}`} scroll={false} aria-current={k === range ? 'page' : undefined}>{label}</Link>)}</nav>
      </div>
      <dl className="flex flex-wrap gap-x-14 gap-y-4 text-lg">
        {([[<Count key="n" value={d.orders} />, 'orders'], [d.orders ? rand(Math.round(d.totalCents / d.orders)) : 'R0', 'average order'], [d.totalCents ? `${Math.round((d.tillCents / d.totalCents) * 100)}%` : '0%', 'sold at the counter'], [`${d.returning}%`, 'from returning customers']] as [React.ReactNode, string][]).map(([v, k]) => <div key={k} className="flex flex-row-reverse items-baseline justify-end gap-2"><dt>{k}</dt><dd className="tab-nums text-3xl font-extrabold">{v}</dd></div>)}
      </dl>
      <Bars key={range} bars={d.bars} title={range === 'day' ? 'Sales by hour' : 'Sales by day'} />
      <section className="card p-6">
        <h2 className="pb-3 text-2xl font-extrabold">Best sellers, {name}</h2>
        {!d.meals.length && <p>Nothing sold in this period yet.</p>}
        <ul>{d.meals.map((m) => (
          <li key={m.name} className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-line py-2.5 sm:grid-cols-[52px_190px_minmax(0,1fr)_90px_110px]">
            {pics.byName.get(m.name) ? <img src={`/media/${pics.byName.get(m.name)}?w=480`} alt="" className="row-span-2 size-13 rounded-[14px] object-cover sm:row-span-1" /> : <span aria-hidden className="row-span-2 size-13 rounded-[14px] bg-photo sm:row-span-1" />}
            <span className="font-bold">{m.name}</span><span aria-hidden className="grow-x col-span-2 col-start-2 row-start-2 h-3 bg-[var(--chart)] sm:col-start-auto sm:col-span-1 sm:row-start-auto" style={{ width: `${(m.n / best) * 100}%`, borderRadius: '99px' }} />
            <span className="tab-nums text-right">{m.n} sold</span><span className="tab-nums hidden text-right font-bold sm:block">{whole(m.cents)}</span>
          </li>
        ))}</ul>
      </section>
      <section className="card grid gap-8 p-6 lg:grid-cols-2" aria-labelledby="daily-h">
        <div className="flex flex-col gap-4">
          <h2 id="daily-h" className="text-2xl font-extrabold">Daily summary</h2>
          <p>{tenant.summaryAt === null ? 'This is off.' : 'This is on.'} Your day in a few lines, sent to you once a day so you do not have to open this page.</p>
          <ThisPhone publicKey={phoneKey()} known={daily.phones} />
          {staff.role === 'OWNER' && <ActionForm action={saveSummary} button="Save daily summary">
            <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" name="on" defaultChecked={tenant.summaryAt !== null} className="size-5" />Send it every day</label>
            <div className="grid gap-4 sm:grid-cols-2"><label className="label">Soon after<select name="at" defaultValue={tenant.summaryAt ?? 1260} className="field">{times.map(([m, name]) => <option key={m} value={m}>{name}</option>)}</select></label><label className="label">Also by email<input name="email" type="email" defaultValue={tenant.summaryEmail} placeholder="Optional" className="field" /></label></div>
            {!process.env.RESEND_API_KEY && <p className="text-muted">Email is not connected yet, so for now it only goes to phones.</p>}
          </ActionForm>}
        </div>
        <div className="flex flex-col gap-4">
          <h3 className="text-xl font-extrabold">Today so far</h3>
          <div className="rounded-[18px] bg-soft p-5"><p className="pb-2 text-lg font-bold">{daily.said.subject}</p>{daily.said.text.split('\n\n').map((l) => <p key={l} className="py-1">{l}</p>)}</div>
          {staff.role === 'OWNER' && <ActionForm action={sendSummaryNow} button="Send me this now"><span /></ActionForm>}
        </div>
      </section>
      <section className="card p-6">
        <h2 className="pb-3 text-2xl font-extrabold">Cash-ups</h2>
        {!shifts.length ? <p>When someone closes the till, their count shows here.</p> : <ul className="tab-nums">{shifts.map((s) => { const off = s.countedCents! - s.expectedCents!; return <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line py-3"><span><strong>{s.staff.name}</strong>, {dayAndTime(s.closedAt!)}</span><span>{rand(s.countedCents!)} counted, {rand(s.cardCents ?? 0)} on card. <strong className={off < 0 ? 'text-alert' : ''}>{off ? `${rand(Math.abs(off))} ${off < 0 ? 'short' : 'over'}` : 'Balanced'}</strong></span></li>; })}</ul>}
      </section>
    </div>
  );
}
